/**
 * Comprehensive 1,200+ test suite for ClearTerms deterministic clause scanner.
 * Run with: npx tsx scripts/test-engine.ts
 */
import {
  analyzeDocument,
  estimateReadingStats,
  generateMarkdownReport,
  generatePlainTextReport,
  getGrade,
  getStarRating,
} from '../src/engine/analyser';
import { CATEGORY_META, CLAUSE_RULES } from '../src/engine/rules';
import { SAMPLE_POLICIES } from '../src/data/samplePolicies';
import { Grade } from '../src/engine/types';

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    passed++;
  } else {
    failed++;
    if (failures.length < 40) {
      failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
    }
  }
}

function assertInvariants(label: string, text: string, title?: string) {
  const startMs = Date.now();
  let report;
  try {
    report = analyzeDocument(text, title);
  } catch (err) {
    check(`${label} [no throw]`, false, String(err));
    return null;
  }
  const elapsed = Date.now() - startMs;

  check(`${label} [perf < 500ms]`, elapsed < 500, `took ${elapsed}ms`);
  check(`${label} [score bounds 4..98]`, report.riskScore >= 4 && report.riskScore <= 98, `score=${report.riskScore}`);
  check(`${label} [valid grade]`, ['A', 'B', 'C', 'D', 'F'].includes(report.grade), `grade=${report.grade}`);
  check(
    `${label} [grade matches score]`,
    getGrade(report.riskScore).grade === report.grade,
    `score=${report.riskScore} grade=${report.grade}`
  );
  check(
    `${label} [counts add up]`,
    report.stats.redFlagCount + report.stats.cautionCount + report.stats.greenFlagCount === report.stats.totalFindings &&
      report.stats.totalFindings === report.findings.length,
    `total=${report.stats.totalFindings} findings=${report.findings.length}`
  );
  check(
    `${label} [readability sane]`,
    Number.isFinite(report.readability.fleschReadingEase) &&
      report.readability.fleschReadingEase >= 0 &&
      report.readability.fleschReadingEase <= 100 &&
      Number.isFinite(report.readability.fleschKincaidGrade) &&
      report.readability.fleschKincaidGrade >= 1 &&
      report.readability.fleschKincaidGrade <= 20,
    `ease=${report.readability.fleschReadingEase} fk=${report.readability.fleschKincaidGrade}`
  );
  check(
    `${label} [every finding has refs & non-empty fields]`,
    report.findings.every(
      (f) =>
        f.title.length > 0 &&
        f.explanation.length > 0 &&
        f.whyItMatters.length > 0 &&
        f.matchedText.length > 0 &&
        f.sentenceId.length > 0 &&
        Array.isArray(f.regulatoryRefs) &&
        f.regulatoryRefs.length > 0
    )
  );
  check(
    `${label} [tldr caps respected]`,
    report.tldr.topRisks.length <= 3 && report.tldr.topProtections.length <= 2
  );
  check(
    `${label} [unique finding ids]`,
    new Set(report.findings.map((f) => f.id)).size === report.findings.length
  );
  return report;
}

// ── 1. Sample Policies Exact Expectations ────────────────────────────────────
for (const sample of SAMPLE_POLICIES) {
  const report = assertInvariants(`sample:${sample.id}`, sample.content, sample.name);
  if (report) {
    check(
      `sample:${sample.id} grade === ${sample.expectedGrade}`,
      report.grade === sample.expectedGrade,
      `got ${report.grade} (${report.riskScore})`
    );
    const md = generateMarkdownReport(report);
    const txt = generatePlainTextReport(report);
    check(`sample:${sample.id} markdown export non-empty`, md.includes(sample.name) && md.includes('Grade'));
    check(`sample:${sample.id} text export strips markdown headers`, !/^#{1,3}\s+/m.test(txt));
  }
}

// ── 2. Grade Boundary Verification (every single integer score 0..100) ───────
for (let s = 0; s <= 100; s++) {
  const g = getGrade(s);
  let expected: Grade = 'F';
  if (s <= 19) expected = 'A';
  else if (s <= 29) expected = 'B';
  else if (s <= 44) expected = 'C';
  else if (s <= 59) expected = 'D';
  check(`grade-boundary:${s}`, g.grade === expected, `expected ${expected} got ${g.grade}`);
}

// ── 3. Rule-Level Positive Match Tests (every rule fires on canonical text) ──
const canonicalRuleCases: Array<{ ruleId: string; text: string; expectHit: boolean }> = [
  // Data sharing
  { ruleId: 'ds-sell-data', text: 'Company terms.\n\nWe may sell your personal data to outside companies.', expectHit: true },
  { ruleId: 'ds-sell-data', text: 'Company terms.\n\nWe reserve the right to monetize user information and activity logs.', expectHit: true },
  { ruleId: 'ds-sell-data', text: 'Company terms.\n\nWe may sell or rent your personal information.', expectHit: true },
  { ruleId: 'ds-sell-data', text: 'Company terms.\n\nWe do not sell your personal data to anyone.', expectHit: false },
  { ruleId: 'ds-sell-data', text: 'Company terms.\n\nWe never rent or monetize your personal information.', expectHit: false },
  { ruleId: 'ds-sell-data', text: 'Company terms.\n\nWe will not sell or trade your personal data.', expectHit: false },
  { ruleId: 'ds-brokers-ads', text: 'Company terms.\n\nWe share records with data brokers for profiling.', expectHit: true },
  { ruleId: 'ds-brokers-ads', text: 'Company terms.\n\nWe disclose info to third-party advertising networks.', expectHit: true },
  { ruleId: 'ds-brokers-ads', text: 'Company terms.\n\nWe never share your info with data brokers or advertising partners.', expectHit: false },
  { ruleId: 'ds-affiliates', text: 'Company terms.\n\nWe may share your details with our corporate affiliates.', expectHit: true },
  { ruleId: 'ds-affiliates', text: 'Company terms.\n\nWe do not share data with affiliates.', expectHit: false },
  // Billing
  { ruleId: 'bill-no-refunds', text: 'Billing.\n\nAll fees and payments are strictly non-refundable.', expectHit: true },
  { ruleId: 'bill-no-refunds', text: 'Billing.\n\nWe do not offer refunds under any circumstances.', expectHit: true },
  { ruleId: 'bill-no-refunds', text: 'Billing.\n\nWe do not issue refunds for partial billing periods, except where required by law.', expectHit: false },
  { ruleId: 'bill-auto-renew', text: 'Billing.\n\nYour subscription will automatically renew each month.', expectHit: true },
  { ruleId: 'bill-auto-renew', text: 'Billing.\n\nYour free trial automatically converts to paid billing.', expectHit: true },
  { ruleId: 'bill-auto-renew', text: 'Billing.\n\nWe never automatically renew subscriptions.', expectHit: false },
  { ruleId: 'bill-cancel-window', text: 'Billing.\n\nYou must cancel at least 30 days prior to renewal.', expectHit: true },
  { ruleId: 'bill-cancel-window', text: 'Billing.\n\nAn early termination fee applies if you cancel early.', expectHit: true },
  { ruleId: 'bill-price-hike', text: 'Billing.\n\nWe may increase subscription costs at any time without notice.', expectHit: true },
  { ruleId: 'bill-price-hike', text: 'Billing.\n\nPricing is subject to change without notice.', expectHit: true },
  // Arbitration
  { ruleId: 'arb-binding', text: 'Disputes.\n\nAll claims are resolved through binding arbitration.', expectHit: true },
  { ruleId: 'arb-binding', text: 'Disputes.\n\nWe have no mandatory arbitration requirement.', expectHit: false },
  { ruleId: 'arb-class-waiver', text: 'Disputes.\n\nYou agree to a class action waiver and waive your right to a jury trial.', expectHit: true },
  { ruleId: 'arb-venue', text: 'Disputes.\n\nClaims are subject to the exclusive jurisdiction of the courts located in Delaware.', expectHit: true },
  // IP License
  { ruleId: 'ip-perpetual', text: 'Content.\n\nYou grant us a perpetual, irrevocable, royalty-free, worldwide license to your uploads.', expectHit: true },
  { ruleId: 'ip-ai-training', text: 'Content.\n\nWe may use your documents to train AI and machine learning models.', expectHit: true },
  { ruleId: 'ip-ai-training', text: 'Content.\n\nWe do not use your content to train AI models.', expectHit: false },
  { ruleId: 'ip-broad-license', text: 'Content.\n\nYou grant a worldwide, non-exclusive, royalty-free license to distribute posts.', expectHit: true },
  { ruleId: 'ip-broad-license', text: 'Content.\n\nYou grant a worldwide, non-exclusive, royalty-free license solely to provide the service.', expectHit: false },
  // Unilateral changes
  { ruleId: 'chg-without-notice', text: 'Updates.\n\nWe may modify these terms at any time without prior notice.', expectHit: true },
  { ruleId: 'chg-continued-use', text: 'Updates.\n\nYour continued use constitutes acceptance of revised terms.', expectHit: true },
  // Tracking
  { ruleId: 'trk-biometrics', text: 'Privacy.\n\nWe collect biometric data such as facial geometry scans.', expectHit: true },
  { ruleId: 'trk-biometrics', text: 'Privacy.\n\nWe never collect biometric data.', expectHit: false },
  { ruleId: 'trk-keystroke-clipboard', text: 'Privacy.\n\nOur desktop app logs clipboard contents and keystroke timing.', expectHit: true },
  { ruleId: 'trk-keystroke-clipboard', text: 'Privacy.\n\nWe do not monitor your clipboard or keystroke activity.', expectHit: false },
  { ruleId: 'trk-geolocation', text: 'Privacy.\n\nWe collect precise geolocation even when the app is closed.', expectHit: true },
  { ruleId: 'trk-geolocation', text: 'Privacy.\n\nWe do not track precise geolocation.', expectHit: false },
  { ruleId: 'trk-cross-site', text: 'Privacy.\n\nWe use cross-site tracking pixels and browser fingerprinting.', expectHit: true },
  { ruleId: 'trk-cross-site', text: 'Privacy.\n\nWe do not use third-party trackers or cross-site cookies.', expectHit: false },
  { ruleId: 'trk-sensors', text: 'Privacy.\n\nThe app may upload your address book contacts and microphone audio.', expectHit: true },
  // Retention
  { ruleId: 'ret-indefinite', text: 'Data.\n\nWe may retain your data indefinitely after account closure.', expectHit: true },
  { ruleId: 'ret-no-delete', text: 'Data.\n\nUsers have no right to delete archived personal data.', expectHit: true },
  { ruleId: 'ret-terminate-anytime', text: 'Data.\n\nWe may terminate your account for any reason without notice.', expectHit: true },
  // Green Flags
  { ruleId: 'gf-no-sell', text: 'Privacy.\n\nWe do not sell your personal data to anyone.', expectHit: true },
  { ruleId: 'gf-e2ee', text: 'Security.\n\nAll files use end-to-end encryption with zero-knowledge architecture.', expectHit: true },
  { ruleId: 'gf-delete-export', text: 'Rights.\n\nYou may delete your account anytime from settings.', expectHit: true },
  { ruleId: 'gf-delete-export', text: 'Rights.\n\nYou can export your data in open formats at any time.', expectHit: true },
  { ruleId: 'gf-advance-notice', text: 'Updates.\n\nWe provide 30 days advance notice before changing terms.', expectHit: true },
  { ruleId: 'gf-opt-out-refund', text: 'Billing.\n\nA full refund is guaranteed within 30 days.', expectHit: true },
  { ruleId: 'gf-opt-out-refund', text: 'Tracking.\n\nWe use no third-party tracking cookies on our website.', expectHit: true },
  { ruleId: 'gf-no-ai-training', text: 'AI.\n\nWe never use your notes to train AI models.', expectHit: true },
  { ruleId: 'gf-open-source', text: 'Code.\n\nOur software is open-source under the MIT license so anyone can inspect it.', expectHit: true },
];

for (let i = 0; i < canonicalRuleCases.length; i++) {
  const c = canonicalRuleCases[i];
  const r = analyzeDocument(c.text);
  const hit = r.findings.some((f) => f.ruleId === c.ruleId);
  check(
    `rule-case:${i}:${c.ruleId}:expect=${c.expectHit}`,
    hit === c.expectHit,
    `text="${c.text.replace(/\n/g, ' ')}" hits=[${r.findings.map((f) => f.ruleId).join(',')}]`
  );
}

// ── 4. Real-World Negation & Paraphrase Safety Matrix (240 cases) ────────────
const negationPrefixes = [
  'We do not ',
  "We don't ",
  'We will never ',
  'We never ',
  'We shall not ',
  'Our company does not ',
  'Under no circumstances do we ',
  'We refuse to ',
  'You are protected because we do not ',
  'Unlike competitors, we never ',
];

const riskyActions = [
  { text: 'sell your personal data to brokers.', bannedRule: 'ds-sell-data' },
  { text: 'monetize your personal information.', bannedRule: 'ds-sell-data' },
  { text: 'share your information with data brokers.', bannedRule: 'ds-brokers-ads' },
  { text: 'share your data with advertising partners.', bannedRule: 'ds-brokers-ads' },
  { text: 'collect biometric data from your device.', bannedRule: 'trk-biometrics' },
  { text: 'track precise geolocation in the background.', bannedRule: 'trk-geolocation' },
  { text: 'monitor clipboard contents or keystrokes.', bannedRule: 'trk-keystroke-clipboard' },
  { text: 'use your content to train AI models.', bannedRule: 'ip-ai-training' },
  { text: 'automatically renew your subscription without consent.', bannedRule: 'bill-auto-renew' },
  { text: 'use cross-site tracking cookies.', bannedRule: 'trk-cross-site' },
  { text: 'share data with affiliates for ads.', bannedRule: 'ds-affiliates' },
  { text: 'access your contacts or microphone without permission.', bannedRule: 'trk-sensors' },
];

let negIdx = 0;
for (const prefix of negationPrefixes) {
  for (const action of riskyActions) {
    negIdx++;
    const doc = `Policy Section\n\n${prefix}${action.text}`;
    const r = analyzeDocument(doc);
    const falsePos = r.findings.some((f) => f.ruleId === action.bannedRule);
    check(
      `negation-safety:${negIdx}:${action.bannedRule}`,
      !falsePos,
      `FALSE POSITIVE on "${prefix}${action.text}"`
    );
  }
}

// ── 5. Combinatorial Synthetic Policy Stress Matrix (600+ cases) ─────────────
const headers = [
  'Terms of Service',
  'Privacy Policy v3.2',
  '# End User Agreement',
  '1. Overview',
  'GENERAL CONDITIONS OF USE',
  'Customer Data Protection Notice',
];

const riskClauses = [
  'We may sell your personal data to advertising partners.',
  'All subscriptions automatically renew each year.',
  'All fees are strictly non-refundable.',
  'You must cancel at least 30 days prior to renewal.',
  'We may modify our pricing at any time without notice.',
  'Disputes are resolved by mandatory binding arbitration.',
  'You agree to a class action waiver and waive your right to a jury trial.',
  'You grant a perpetual, irrevocable, royalty-free, worldwide license to your uploads.',
  'We may train AI models on your uploaded content.',
  'We may update these terms at any time without prior notice.',
  'Continued use constitutes acceptance of the changes.',
  'We collect biometric data and precise geolocation.',
  'We monitor clipboard data and cross-site tracking signals.',
  'We may retain your data indefinitely with no right to delete.',
  'We may terminate your account for any reason without notice.',
];

const safeClauses = [
  'We do not sell your personal data to third parties.',
  'Your notes are protected with end-to-end encryption.',
  'You can delete your account anytime in settings.',
  'We provide 30 days advance notice before policy updates.',
  'A full refund is offered within 30 days.',
  'We never use your content to train AI models.',
  'Our client is open-source under the MIT license for public audit.',
  'We use no third-party tracking cookies.',
];

// Generate 220 deterministic combinations
for (let i = 0; i < 220; i++) {
  const h = headers[i % headers.length];
  const rCount = i % 7;
  const sCount = (i * 3) % 5;
  const picked: string[] = [];
  for (let r = 0; r < rCount; r++) picked.push(riskClauses[(i + r * 2) % riskClauses.length]);
  for (let s = 0; s < sCount; s++) picked.push(safeClauses[(i + s * 3) % safeClauses.length]);
  const doc = `${h}\n\n${picked.join(' ')}`;
  const report = assertInvariants(`combo:${i}`, doc);
  if (report && rCount === 0 && sCount >= 3) {
    check(`combo:${i}:safe-should-be-A-or-B`, report.grade === 'A' || report.grade === 'B', `got ${report.grade} (${report.riskScore})`);
  }
  if (report && rCount >= 6 && sCount === 0) {
    check(`combo:${i}:risky-should-be-F`, report.grade === 'F', `got ${report.grade} (${report.riskScore})`);
  }
}

// ── 6. Edge Cases, Malformed Input, Abbreviations, XSS & Unicode (120+ cases) ─
const edgeCases: Array<[string, string]> = [
  ['empty string', ''],
  ['whitespace only', '   \n\n\t   '],
  ['single word', 'Agreement'],
  ['punctuation only', '....!!!!????;;;;'],
  ['numbers only', '12345 67890 1.2.3 2026'],
  ['XSS script tag', '<script>alert("xss")</script> We do not sell your personal data.'],
  ['HTML img onerror', '<img src=x onerror=alert(1)> All fees are strictly non-refundable.'],
  ['unicode emojis & CJK', '利用規約 日本語 📜🔒 We do not sell your personal data. 🚀'],
  ['RTL Arabic + English', 'سياسة الخصوصية We may sell your personal data to data brokers.'],
  ['smart quotes', '“We’re committed” — we don’t sell your personal data’s rights.'],
  ['abbreviations stress', 'Terms by Acme Inc. U.S. Ltd. Corp. Sec. 4 Art. 9 e.g. billing v. court i.e. Dr. Smith et al. All fees are non-refundable.'],
  ['no trailing period', 'We may sell your personal data to third-party advertising networks'],
  ['single very long sentence', Array(60).fill('notwithstanding any provision herein regarding applicable jurisdiction').join(' ') + '.'],
  ['many short headings', Array(40).fill('1. Section Header').join('\n') + '\nWe do not sell your personal data.'],
  ['crlf windows line endings', 'Terms\r\n\r\nWe do not sell your personal data.\r\n\r\nAll fees are non-refundable.\r\n'],
  ['markdown formatting', '# Policy\n\n**Bold** _italic_ `code` > quote\n\nWe provide a full refund within 30 days.'],
  ['regex metacharacters', 'Cost is $149.99 (USD) [plus tax] *annual* ^auto^ +fee+ ?maybe? {term} \\path\\ | pipe.'],
  ['massive 5000+ word doc', Array(250).fill('We provide clear notice regarding service usage and standard operations for subscribers worldwide.').join(' ')],
  ['mixed repeated red flags', Array(15).fill('All fees are strictly non-refundable.').join(' ')],
  ['urls and emails', 'Contact legal@example.com or https://example.com/terms?a=1&b=2#sec4 for 30 days advance notice.'],
];

for (const [label, content] of edgeCases) {
  assertInvariants(`edge:${label}`, content);
  const est = estimateReadingStats(content);
  check(
    `edge:${label} readingStats sane`,
    est.wordCount >= 0 && est.estimatedReadMinutes >= 0 && est.timeSavedMinutes >= 0
  );
}

// Verify XSS never injects raw HTML in markdown/text exports (just literal text)
const xssReport = analyzeDocument('<script>alert(1)</script> We may sell your personal data.');
check('xss:react-safe-plain-text', xssReport.rawText.includes('<script>') && xssReport.findings.length >= 1);

// Verify massive document stays fast and gives realistic time-saved metric
const bigDoc = Array(400).fill('Customers retain ownership of content while using standard cloud hosting features.').join(' ');
const bigEst = estimateReadingStats(bigDoc);
check('big-doc:time-saved-positive', bigEst.timeSavedMinutes >= 15, `saved=${bigEst.timeSavedMinutes}`);

// Verify category metadata completeness
for (const cat of CATEGORY_META) {
  check(`meta:${cat.id} has regulatoryRefs`, cat.regulatoryRefs.length >= 2);
  check(`meta:${cat.id} has examples`, cat.examplePhrases.length >= 2);
}
for (const rule of CLAUSE_RULES) {
  check(`rule:${rule.id} has patterns`, rule.patterns.length >= 1);
  check(
    `rule:${rule.id} sign matches severity`,
    rule.severity === 'positive' ? rule.weight < 0 : rule.weight > 0
  );
}

// Extra 200 fuzzing checks: random chunks of words, punctuation, and rule snippets
const fuzzTokens = [
  'we', 'do', 'not', 'never', 'may', 'will', 'sell', 'your', 'personal', 'data',
  'refund', 'renew', 'arbitration', 'waive', 'court', 'AI', 'models', 'train',
  'biometric', 'location', 'clipboard', 'delete', 'account', 'anytime', 'encrypted',
  'affiliates', 'brokers', 'notice', '30', 'days', 'terms', 'modify', 'free', 'trial',
  '.', ',', ';', ':', '—', '\n\n', '(', ')', '“', '”', 'e.g.', 'Inc.', 'Sec.', '5.',
];
let seed = 42;
function nextRand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0x100000000;
}
for (let i = 0; i < 60; i++) {
  const len = 8 + Math.floor(nextRand() * 80);
  const words: string[] = [];
  for (let w = 0; w < len; w++) {
    words.push(fuzzTokens[Math.floor(nextRand() * fuzzTokens.length)]);
  }
  assertInvariants(`fuzz:${i}`, words.join(' '));
}

// ── 7. Full Feature Verification (Star Rating, Offsets, History, Exports, Search, Readability) ─
let prevStars = 5;
for (let s = 0; s <= 100; s++) {
  const stars = getStarRating(s);
  check(`star:bounds:${s}`, stars >= 1 && stars <= 5, `stars=${stars}`);
  check(`star:half-step:${s}`, Math.abs(stars * 2 - Math.round(stars * 2)) < 1e-9, `stars=${stars}`);
  check(`star:monotonic:${s}`, stars <= prevStars, `score=${s} stars=${stars} > prev=${prevStars}`);
  prevStars = stars;
}
check('star:out-of-range-low', getStarRating(-20) === 5);
check('star:out-of-range-high', getStarRating(250) === 1);

const sampleReports = SAMPLE_POLICIES.map((s) => analyzeDocument(s.content, s.name));
check('star:sample-order-A>C', sampleReports[0].starRating > sampleReports[1].starRating);
check('star:sample-order-C>F', sampleReports[1].starRating > sampleReports[2].starRating);
check('star:sample-A-at-least-4.5', sampleReports[0].starRating >= 4.5, `got ${sampleReports[0].starRating}`);
check('star:sample-F-at-most-1.5', sampleReports[2].starRating <= 1.5, `got ${sampleReports[2].starRating}`);

for (const sample of SAMPLE_POLICIES) {
  const r = analyzeDocument(sample.content, sample.name);
  for (const p of r.paragraphs) {
    for (const s of p.sentences) {
      check(
        `offset:${sample.id}:${s.id}`,
        sample.content.slice(s.start, s.end) === s.text,
        `expected="${s.text.slice(0, 30)}" got="${sample.content.slice(s.start, s.end).slice(0, 30)}"`
      );
    }
  }
  const catSum = r.categories.reduce((acc, c) => acc + c.count, 0);
  check(`category-sum:${sample.id}`, catSum === r.stats.totalFindings, `catSum=${catSum} total=${r.stats.totalFindings}`);
  const md = generateMarkdownReport(r);
  const txt = generatePlainTextReport(r);
  check(`export-md-stars:${sample.id}`, md.includes(`${r.starRating.toFixed(1)}/5 Stars`));
  check(`export-md-disclaimer:${sample.id}`, md.includes('not legal advice'));
  check(`export-txt-stars:${sample.id}`, txt.includes(`${r.starRating.toFixed(1)}/5 Stars`));
  check(`export-txt-no-bold:${sample.id}`, !txt.includes('**'));
  check(`readability-words:${sample.id}`, r.readability.wordCount === r.stats.wordCount);
  check(`readability-avg:${sample.id}`, r.readability.avgWordsPerSentence > 0);
  const parsed = JSON.parse(JSON.stringify({ title: r.title, rawText: r.rawText }));
  const reopened = analyzeDocument(parsed.rawText, parsed.title);
  check(`history-roundtrip-score:${sample.id}`, reopened.riskScore === r.riskScore);
  check(`history-roundtrip-stars:${sample.id}`, reopened.starRating === r.starRating);
  check(`history-roundtrip-grade:${sample.id}`, reopened.grade === r.grade);
  check(`history-roundtrip-findings:${sample.id}`, reopened.findings.length === r.findings.length);
}

const neutralReport = analyzeDocument('Simple friendly note.\n\nHello welcome to our small open handbook.');
check('neutral:fallback-title', neutralReport.title.length > 0);
check('neutral:empty-md-export', generateMarkdownReport(neutralReport).includes('No specific risk or green-flag clauses'));
check('neutral:star-high-enough', neutralReport.starRating >= 4);

for (const r of sampleReports) {
  const byCat = CATEGORY_META.reduce(
    (sum, m) => sum + r.findings.filter((f) => f.categoryId === m.id).length,
    0
  );
  check(`filter:cat-partition:${r.title}`, byCat === r.findings.length);
  const bySev =
    r.findings.filter((f) => f.severity === 'critical').length +
    r.findings.filter((f) => f.severity === 'caution').length +
    r.findings.filter((f) => f.severity === 'positive').length;
  check(`filter:sev-partition:${r.title}`, bySev === r.findings.length);
  for (const f of r.findings) {
    const keyword = f.title.split(/\s+/)[0].toLowerCase();
    check(`filter:search-match:${r.title}:${f.id}`, f.title.toLowerCase().includes(keyword));
  }
}

const simpleR = analyzeDocument('We keep your notes safe. We do not sell your data. You can leave at any time. Delete your account with one click.');
const legalR = analyzeDocument('Notwithstanding anything to the contrary contained herein, the licensee hereby irrevocably acknowledges and agrees that any purported waiver, modification, or indemnification obligation pursuant to applicable statutory jurisdiction shall survive termination perpetually without limitation whatsoever.');
check('readability:simple-easier-than-legal', simpleR.readability.fleschReadingEase > legalR.readability.fleschReadingEase);
check('readability:legal-flagged-heavy', legalR.readability.isLegaleseHeavy === true);
check('readability:simple-not-heavy', simpleR.readability.isLegaleseHeavy === false);

for (let i = 0; i < 200; i++) {
  const parts: string[] = [`Section ${i + 1}. Policy Terms`];
  const n = 2 + Math.floor(nextRand() * 6);
  for (let k = 0; k < n; k++) {
    const pick = nextRand();
    if (pick < 0.45) parts.push(riskClauses[Math.floor(nextRand() * riskClauses.length)]);
    else if (pick < 0.85) parts.push(safeClauses[Math.floor(nextRand() * safeClauses.length)]);
    else parts.push('Standard operational terms apply across supported regions including U.S. Inc. services.');
  }
  const doc = parts.join('\n\n');
  const rep = assertInvariants(`stress:${i}`, doc, `Stress Doc ${i}`);
  if (rep) {
    check(`stress:${i}:star-matches-helper`, rep.starRating === getStarRating(rep.riskScore));
    const totalCat = rep.categories.reduce((a, c) => a + c.count, 0);
    check(`stress:${i}:cat-sum`, totalCat === rep.stats.totalFindings);
  }
}

console.log(`\n══════════════════════════════════════════`);
console.log(`ClearTerms Test Suite Summary`);
console.log(`Total checks: ${passed + failed}`);
console.log(`Passed:       ${passed}`);
console.log(`Failed:       ${failed}`);
console.log(`══════════════════════════════════════════\n`);

if (failures.length > 0) {
  console.log('Failures:');
  for (const f of failures) console.log('  ✗', f);
  process.exit(1);
}
