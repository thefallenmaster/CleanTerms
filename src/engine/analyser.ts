import { CATEGORY_MAP, CATEGORY_META, CLAUSE_RULES } from './rules';
import {
  AnalysisReport,
  CategoryId,
  CategorySummary,
  DocumentParagraph,
  DocumentSentence,
  Finding,
  Grade,
  ReadabilityMetrics,
  Severity,
} from './types';

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 3,
  caution: 2,
  positive: 1,
};

function countSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!cleaned) return 0;
  if (cleaned.length <= 3) return 1;
  const trimmed = cleaned.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, matches ? matches.length : 1);
}

function isLikelyHeading(paragraph: string): boolean {
  const trimmed = paragraph.trim();
  if (!trimmed || trimmed.length > 96) return false;
  if (/[.!?]$/.test(trimmed)) return false;
  if (/^#{1,6}\s+/.test(trimmed)) return true;
  if (/^\d+(\.\d+)*\.?\s+[A-Z]/.test(trimmed) && trimmed.split(/\s+/).length <= 12) return true;
  const words = trimmed.split(/\s+/);
  if (words.length <= 8 && words.every((w) => /^[A-Z0-9&/'()—-]+$/.test(w) || /^[A-Z]/.test(w))) {
    return true;
  }
  return false;
}

interface RawSentenceSpan {
  text: string;
  start: number;
  end: number;
}

/**
 * Splits a paragraph into sentence spans while preserving exact character offsets.
 * Avoids splitting on common legal abbreviations (e.g., e.g., i.e., U.S., Inc., Sec., Art., No., v.).
 */
function segmentParagraph(paragraphText: string, paragraphStartOffset: number): RawSentenceSpan[] {
  const spans: RawSentenceSpan[] = [];
  const abbreviations = /\b(?:e\.g|i\.e|u\.s|u\.k|e\.u|inc|ltd|llc|corp|co|vs|v|sec|art|no|mr|mrs|ms|dr|etc|approx|al)$/i;

  let sentenceStart = 0;
  const len = paragraphText.length;

  for (let i = 0; i < len; i++) {
    const ch = paragraphText[i];
    const isTerminator = ch === '.' || ch === '!' || ch === '?';
    if (!isTerminator) continue;

    // Look ahead for closing quotes/parens then whitespace or end of paragraph
    let lookAhead = i + 1;
    while (lookAhead < len && /["'”’)\]]/.test(paragraphText[lookAhead])) {
      lookAhead++;
    }
    const atEnd = lookAhead === len;
    const followedBySpace = lookAhead < len && /\s/.test(paragraphText[lookAhead]);
    if (!atEnd && !followedBySpace) continue;

    // Skip abbreviations and section numbers like "1." at start of line
    const beforeDot = paragraphText.slice(sentenceStart, i).trim();
    if (ch === '.' && (abbreviations.test(beforeDot) || /^\d+$/.test(beforeDot))) {
      continue;
    }
    if (ch === '.' && /\s\d+$/.test(beforeDot)) {
      continue;
    }

    const rawSlice = paragraphText.slice(sentenceStart, lookAhead);
    const trimmed = rawSlice.trim();
    if (trimmed.length > 0) {
      const leadTrim = rawSlice.indexOf(trimmed);
      const start = paragraphStartOffset + sentenceStart + leadTrim;
      spans.push({
        text: trimmed,
        start,
        end: start + trimmed.length,
      });
    }
    sentenceStart = lookAhead;
  }

  // Remaining tail
  const tail = paragraphText.slice(sentenceStart);
  const trimmedTail = tail.trim();
  if (trimmedTail.length > 0) {
    const leadTrim = tail.indexOf(trimmedTail);
    const start = paragraphStartOffset + sentenceStart + leadTrim;
    spans.push({
      text: trimmedTail,
      start,
      end: start + trimmedTail.length,
    });
  }

  return spans;
}

function buildParagraphs(rawText: string): { paragraphs: DocumentParagraph[]; flatSentences: DocumentSentence[] } {
  const paragraphs: DocumentParagraph[] = [];
  const flatSentences: DocumentSentence[] = [];
  const blockRegex = /[^\n]+(?:\n(?!\s*\n)[^\n]+)*/g;
  let match: RegExpExecArray | null;
  let paragraphIndex = 0;
  let sentenceCounter = 0;

  const pushBlock = (rawBlock: string, blockStart: number) => {
    const trimmed = rawBlock.trim();
    if (!trimmed) return;

    const leadOffset = rawBlock.indexOf(trimmed);
    const heading = isLikelyHeading(trimmed);

    const sentences: DocumentSentence[] = heading
      ? [
          {
            id: `s-${++sentenceCounter}`,
            text: trimmed,
            start: blockStart + leadOffset,
            end: blockStart + leadOffset + trimmed.length,
            paragraphIndex,
            dominantSeverity: null,
            findings: [],
          },
        ]
      : segmentParagraph(rawBlock, blockStart).map((span) => ({
          id: `s-${++sentenceCounter}`,
          text: span.text,
          start: span.start,
          end: span.end,
          paragraphIndex,
          dominantSeverity: null,
          findings: [],
        }));

    for (const s of sentences) {
      flatSentences.push(s);
    }

    paragraphs.push({
      index: paragraphIndex,
      rawText: trimmed,
      isHeading: heading,
      sentences,
    });
    paragraphIndex++;
  };

  while ((match = blockRegex.exec(rawText)) !== null) {
    const rawBlock = match[0];
    const blockStart = match.index;
    const firstNewline = rawBlock.indexOf('\n');

    if (firstNewline !== -1) {
      const firstLine = rawBlock.slice(0, firstNewline);
      if (isLikelyHeading(firstLine)) {
        pushBlock(firstLine, blockStart);
        const rest = rawBlock.slice(firstNewline + 1);
        pushBlock(rest, blockStart + firstNewline + 1);
        continue;
      }
    }

    pushBlock(rawBlock, blockStart);
  }

  return { paragraphs, flatSentences };
}

function computeReadability(rawText: string, sentenceCount: number): ReadabilityMetrics {
  const words = rawText.match(/[A-Za-z0-9'-]+/g) ?? [];
  const wordCount = words.length;
  const safeSentences = Math.max(1, sentenceCount);
  const safeWords = Math.max(1, wordCount);

  let syllableCount = 0;
  for (const w of words) {
    if (/[a-zA-Z]/.test(w)) {
      syllableCount += countSyllables(w);
    }
  }

  const avgWordsPerSentence = Number((wordCount / safeSentences).toFixed(1));
  const avgSyllablesPerWord = syllableCount / safeWords;

  const fleschEaseRaw = 206.835 - 1.015 * (wordCount / safeSentences) - 84.6 * avgSyllablesPerWord;
  const fleschReadingEase = Math.max(0, Math.min(100, Math.round(fleschEaseRaw)));

  const fkGradeRaw = 0.39 * (wordCount / safeSentences) + 11.8 * avgSyllablesPerWord - 15.59;
  const fleschKincaidGrade = Math.max(1, Math.min(20, Number(fkGradeRaw.toFixed(1))));

  let label = 'Plain English';
  let description = 'Clear and approachable for everyday readers.';
  let isLegaleseHeavy = false;

  if (fleschReadingEase < 30 || avgWordsPerSentence >= 30) {
    label = 'Dense Legalese';
    description = 'Very long, complex sentences typical of hard-to-read legal walls of text.';
    isLegaleseHeavy = true;
  } else if (fleschReadingEase < 50 || avgWordsPerSentence >= 22) {
    label = 'Difficult';
    description = 'College-level legal phrasing; slow down on key clauses.';
    isLegaleseHeavy = true;
  } else if (fleschReadingEase < 65) {
    label = 'Moderate';
    description = 'Reasonably readable, with a handful of formal terms.';
  }

  return {
    wordCount,
    sentenceCount: safeSentences,
    syllableCount,
    avgWordsPerSentence,
    fleschReadingEase,
    fleschKincaidGrade,
    label,
    description,
    isLegaleseHeavy,
  };
}

export function getStarRating(riskScore: number): number {
  const clamped = Math.max(0, Math.min(100, riskScore));
  // Higher risk score -> lower fairness star rating (1.0 to 5.0 in 0.5 steps)
  const raw = 5 - (clamped / 100) * 4;
  return Math.max(1, Math.min(5, Math.round(raw * 2) / 2));
}

export function getGrade(score: number): {
  grade: Grade;
  verdictLabel: string;
  verdictDescription: string;
} {
  if (score <= 19) {
    return {
      grade: 'A',
      verdictLabel: 'Looks Fair',
      verdictDescription: 'Transparent, user-friendly terms with meaningful privacy protections and few surprises.',
    };
  }
  if (score <= 29) {
    return {
      grade: 'B',
      verdictLabel: 'Looks Fair',
      verdictDescription: 'Mostly reasonable terms with only minor standard clauses worth glancing over.',
    };
  }
  if (score <= 44) {
    return {
      grade: 'C',
      verdictLabel: 'Mixed / Read Carefully',
      verdictDescription: 'A typical mix of protections and one-sided clauses. Check the highlighted amber and red sections.',
    };
  }
  if (score <= 59) {
    return {
      grade: 'D',
      verdictLabel: 'Mixed / Read Carefully',
      verdictDescription: 'Multiple concerning clauses that limit your rights, privacy, or billing flexibility.',
    };
  }
  return {
    grade: 'F',
    verdictLabel: 'High Risk — Many Red Flags',
    verdictDescription: 'Heavily tilted against the user with serious privacy, billing, or legal-rights traps.',
  };
}

export function estimateReadingStats(text: string): {
  wordCount: number;
  estimatedReadMinutes: number;
  timeSavedMinutes: number;
} {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  // Average legal reading speed is slower (~180 wpm) than casual reading (~238 wpm)
  const estimatedReadMinutes = words > 0 ? Math.max(1, Math.round(words / 180)) : 0;
  const scanReadMinutes = words > 0 ? 1 : 0;
  const timeSavedMinutes = Math.max(0, estimatedReadMinutes - scanReadMinutes);
  return { wordCount: words, estimatedReadMinutes, timeSavedMinutes };
}

export function analyzeDocument(rawText: string, customTitle?: string): AnalysisReport {
  const trimmedDoc = rawText.trim();
  const { paragraphs, flatSentences } = buildParagraphs(rawText);

  const findings: Finding[] = [];
  let findingCounter = 0;

  // Track rule hits to apply diminishing returns after repeated identical phrasing
  const ruleHitCounts = new Map<string, number>();

  for (const sentence of flatSentences) {
    // Skip section headings so only actual contractual clauses are highlighted
    if (paragraphs[sentence.paragraphIndex]?.isHeading) {
      continue;
    }

    for (const rule of CLAUSE_RULES) {
      if (rule.unlessMatches?.some((re) => re.test(sentence.text))) {
        continue;
      }

      let matchedSnippet: string | null = null;
      for (const pattern of rule.patterns) {
        const m = sentence.text.match(pattern);
        if (m && m[0]) {
          matchedSnippet = m[0].trim();
          break;
        }
      }

      if (!matchedSnippet) continue;

      const prevHits = ruleHitCounts.get(rule.id) ?? 0;
      ruleHitCounts.set(rule.id, prevHits + 1);

      const category = CATEGORY_MAP.get(rule.categoryId);
      const finding: Finding = {
        id: `f-${++findingCounter}`,
        ruleId: rule.id,
        categoryId: rule.categoryId,
        categoryName: category?.name ?? rule.categoryId,
        severity: rule.severity,
        weight: rule.weight,
        title: rule.title,
        explanation: rule.explanation,
        whyItMatters: rule.whyItMatters,
        regulatoryRefs: category?.regulatoryRefs ?? [],
        matchedText: matchedSnippet,
        sentenceText: sentence.text,
        sentenceId: sentence.id,
        paragraphIndex: sentence.paragraphIndex,
        start: sentence.start,
        end: sentence.end,
      };

      findings.push(finding);
      sentence.findings.push(finding);

      if (
        !sentence.dominantSeverity ||
        SEVERITY_RANK[finding.severity] > SEVERITY_RANK[sentence.dominantSeverity]
      ) {
        sentence.dominantSeverity = finding.severity;
      }
    }
  }

  // Deterministic weighted scoring with diminishing returns per repeated rule
  // Baseline of 14 represents a neutral document with no notable clauses.
  // Caution clauses scale more gently (0.45x) so typical mixed policies land in C/D
  // rather than saturating to F like truly predatory policies with many critical traps.
  let criticalTotal = 0;
  let cautionTotal = 0;
  let positiveTotal = 0;
  const seenWeight = new Map<string, number>();
  const categoryScoreContrib = new Map<CategoryId, number>();

  for (const f of findings) {
    const count = seenWeight.get(f.ruleId) ?? 0;
    seenWeight.set(f.ruleId, count + 1);
    const repeatMultiplier = count === 0 ? 1 : count === 1 ? 0.45 : 0.15;

    let effectiveDelta = 0;
    if (f.severity === 'critical') {
      effectiveDelta = f.weight * 0.62 * repeatMultiplier;
      criticalTotal += effectiveDelta;
    } else if (f.severity === 'caution') {
      effectiveDelta = f.weight * 0.34 * repeatMultiplier;
      cautionTotal += effectiveDelta;
    } else {
      effectiveDelta = f.weight * 0.78 * repeatMultiplier;
      positiveTotal += effectiveDelta;
    }

    categoryScoreContrib.set(
      f.categoryId,
      (categoryScoreContrib.get(f.categoryId) ?? 0) + effectiveDelta
    );
  }

  const redFlagCount = findings.filter((f) => f.severity === 'critical').length;
  const cautionCount = findings.filter((f) => f.severity === 'caution').length;
  const greenFlagCount = findings.filter((f) => f.severity === 'positive').length;

  // Cap caution-only accumulation so a document without severe traps stays moderate
  const cappedCaution = Math.min(34, cautionTotal);
  let rawScore = (findings.length === 0 ? 15 : 14) + criticalTotal + cappedCaution + positiveTotal;

  let riskScore = Math.round(rawScore);
  if (redFlagCount >= 5) {
    riskScore = Math.max(riskScore, 74);
  } else if (redFlagCount >= 4 && greenFlagCount === 0) {
    riskScore = Math.max(riskScore, 62);
  } else if (redFlagCount >= 3 && cautionCount >= 3 && greenFlagCount === 0) {
    riskScore = Math.max(riskScore, 61);
  } else if (redFlagCount === 0 && riskScore > 52) {
    riskScore = 52;
  }
  riskScore = Math.max(4, Math.min(98, riskScore));

  const { grade, verdictLabel, verdictDescription } = getGrade(riskScore);

  const categories: CategorySummary[] = CATEGORY_META.map((meta) => {
    const catFindings = findings.filter((f) => f.categoryId === meta.id);
    return {
      id: meta.id,
      name: meta.name,
      shortLabel: meta.shortLabel,
      count: catFindings.length,
      criticalCount: catFindings.filter((f) => f.severity === 'critical').length,
      cautionCount: catFindings.filter((f) => f.severity === 'caution').length,
      positiveCount: catFindings.filter((f) => f.severity === 'positive').length,
      scoreContribution: Math.round(categoryScoreContrib.get(meta.id) ?? 0),
      isPositive: Boolean(meta.isPositive),
      regulatoryRefs: meta.regulatoryRefs,
    };
  });

  // Sort findings: critical first (by weight desc), then caution, then positive
  const sortedFindings = [...findings].sort((a, b) => {
    const rankDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (rankDiff !== 0) return rankDiff;
    return Math.abs(b.weight) - Math.abs(a.weight);
  });

  // Deduplicate TL;DR items by ruleId so users get distinct top risks and protections
  const uniqueByRule = (items: Finding[]): Finding[] => {
    const seen = new Set<string>();
    const out: Finding[] = [];
    for (const item of items) {
      if (seen.has(item.ruleId)) continue;
      seen.add(item.ruleId);
      out.push(item);
    }
    return out;
  };

  const topRisks = uniqueByRule(
    sortedFindings.filter((f) => f.severity === 'critical' || f.severity === 'caution')
  ).slice(0, 3);

  const topProtections = uniqueByRule(
    sortedFindings.filter((f) => f.severity === 'positive')
  ).slice(0, 2);

  let headline = 'No major red flags detected in the scanned text.';
  if (redFlagCount >= 4) {
    headline = `Watch out: ${redFlagCount} critical red flags found across ${
      categories.filter((c) => !c.isPositive && c.criticalCount > 0).length
    } risk areas.`;
  } else if (redFlagCount > 0) {
    headline = `Found ${redFlagCount} critical red ${redFlagCount === 1 ? 'flag' : 'flags'} and ${cautionCount} caution ${
      cautionCount === 1 ? 'clause' : 'clauses'
    } worth reading closely.`;
  } else if (cautionCount > 0) {
    headline = `No critical traps detected, though ${cautionCount} caution ${
      cautionCount === 1 ? 'clause' : 'clauses'
    } deserve a quick glance.`;
  } else if (greenFlagCount > 0) {
    headline = `Strong privacy posture with ${greenFlagCount} user-friendly ${
      greenFlagCount === 1 ? 'protection' : 'protections'
    } identified.`;
  }

  const proseSentenceCount = Math.max(
    1,
    flatSentences.filter((s) => {
      const p = paragraphs[s.paragraphIndex];
      return p && !p.isHeading;
    }).length
  );
  const readability = computeReadability(trimmedDoc, proseSentenceCount);
  const { estimatedReadMinutes, timeSavedMinutes } = estimateReadingStats(trimmedDoc);

  // Derive document title from first heading/line if not provided
  const firstHeading = paragraphs.find((p) => p.isHeading)?.rawText.replace(/^#+\s*/, '');
  const title =
    customTitle?.trim() ||
    (firstHeading && firstHeading.length <= 60 ? firstHeading : 'Untitled Policy');

  return {
    id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    rawText,
    analyzedAt: new Date().toISOString(),
    riskScore,
    starRating: getStarRating(riskScore),
    grade,
    verdictLabel,
    verdictDescription,
    stats: {
      wordCount: readability.wordCount,
      characterCount: rawText.length,
      estimatedReadMinutes,
      scanReadMinutes: readability.wordCount > 0 ? 1 : 0,
      timeSavedMinutes,
      redFlagCount,
      cautionCount,
      greenFlagCount,
      totalFindings: findings.length,
    },
    readability,
    categories,
    findings: sortedFindings,
    paragraphs,
    tldr: {
      topRisks,
      topProtections,
      headline,
    },
  };
}

export function generateMarkdownReport(report: AnalysisReport): string {
  const dateStr = new Date(report.analyzedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const lines: string[] = [
    `# ClearTerms Report: ${report.title}`,
    `Scanned locally on ${dateStr} · Nothing uploaded`,
    '',
    `## Verdict: ${report.starRating.toFixed(1)}/5 Stars · Grade ${report.grade} (${report.riskScore}/100) — ${report.verdictLabel}`,
    report.verdictDescription,
    '',
    `- **Red Flags:** ${report.stats.redFlagCount}`,
    `- **Caution Clauses:** ${report.stats.cautionCount}`,
    `- **Green Flags:** ${report.stats.greenFlagCount}`,
    `- **Document Length:** ${report.stats.wordCount.toLocaleString()} words (~${report.stats.estimatedReadMinutes} min manual read)`,
    `- **Readability:** ${report.readability.label} (Grade ${report.readability.fleschKincaidGrade} · Flesch Ease ${report.readability.fleschReadingEase}/100 · ${report.readability.avgWordsPerSentence} avg words/sentence)`,
    '',
    `## TL;DR Summary`,
    report.tldr.headline,
    '',
  ];

  if (report.tldr.topRisks.length > 0) {
    lines.push('### Top Risks');
    report.tldr.topRisks.forEach((f, idx) => {
      lines.push(`${idx + 1}. **${f.title}** (${f.categoryName}) — ${f.explanation}`);
      lines.push(`   > "${f.sentenceText}"`);
    });
    lines.push('');
  }

  if (report.tldr.topProtections.length > 0) {
    lines.push('### User-Friendly Protections');
    report.tldr.topProtections.forEach((f, idx) => {
      lines.push(`${idx + 1}. **${f.title}** — ${f.explanation}`);
    });
    lines.push('');
  }

  lines.push('## All Flagged Clauses');
  if (report.findings.length === 0) {
    lines.push('No specific risk or green-flag clauses matched our local rules.');
  } else {
    for (const f of report.findings) {
      const tag = f.severity === 'critical' ? '[RED FLAG]' : f.severity === 'caution' ? '[CAUTION]' : '[GREEN FLAG]';
      lines.push(`- ${tag} **${f.title}** (${f.categoryName})`);
      lines.push(`  - Plain English: ${f.explanation}`);
      lines.push(`  - Why it matters: ${f.whyItMatters}`);
      if (f.regulatoryRefs.length > 0) {
        lines.push(`  - Related standards: ${f.regulatoryRefs.join(' · ')}`);
      }
      lines.push(`  - Excerpt: "${f.sentenceText}"`);
    }
  }

  lines.push('');
  lines.push('---');
  lines.push('Generated locally with ClearTerms. Informational summary only — not legal advice.');
  return lines.join('\n');
}

export function generatePlainTextReport(report: AnalysisReport): string {
  return generateMarkdownReport(report)
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/^>\s+/gm, '  ')
    .replace(/---/g, '------------------------------------------------------------');
}
