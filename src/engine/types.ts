export type Severity = 'critical' | 'caution' | 'positive';

export type CategoryId =
  | 'data-sharing'
  | 'billing'
  | 'arbitration'
  | 'ip-license'
  | 'unilateral-changes'
  | 'tracking'
  | 'retention'
  | 'green-flags';

export type Grade = 'A' | 'B' | 'C' | 'D' | 'F';

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  shortLabel: string;
  description: string;
  weightLabel: string;
  isPositive?: boolean;
  examplePhrases: string[];
  /** Real public government statutes & regulators commonly governing this area */
  regulatoryRefs: string[];
}

export interface ClauseRule {
  id: string;
  categoryId: CategoryId;
  severity: Severity;
  /** Positive number for risk points, negative number for fairness credit */
  weight: number;
  title: string;
  explanation: string;
  whyItMatters: string;
  patterns: RegExp[];
  /** Optional regexes that suppress this rule if matched in the same sentence */
  unlessMatches?: RegExp[];
}

export interface Finding {
  id: string;
  ruleId: string;
  categoryId: CategoryId;
  categoryName: string;
  severity: Severity;
  weight: number;
  title: string;
  explanation: string;
  whyItMatters: string;
  regulatoryRefs: string[];
  matchedText: string;
  sentenceText: string;
  sentenceId: string;
  paragraphIndex: number;
  start: number;
  end: number;
}

export interface DocumentSentence {
  id: string;
  text: string;
  start: number;
  end: number;
  paragraphIndex: number;
  /** Highest-priority severity among findings in this sentence, if any */
  dominantSeverity: Severity | null;
  findings: Finding[];
}

export interface DocumentParagraph {
  index: number;
  rawText: string;
  isHeading: boolean;
  sentences: DocumentSentence[];
}

export interface CategorySummary {
  id: CategoryId;
  name: string;
  shortLabel: string;
  count: number;
  criticalCount: number;
  cautionCount: number;
  positiveCount: number;
  scoreContribution: number;
  isPositive: boolean;
  regulatoryRefs: string[];
}

export interface ReadabilityMetrics {
  wordCount: number;
  sentenceCount: number;
  syllableCount: number;
  avgWordsPerSentence: number;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  label: string;
  description: string;
  isLegaleseHeavy: boolean;
}

export interface AnalysisStats {
  wordCount: number;
  characterCount: number;
  estimatedReadMinutes: number;
  scanReadMinutes: number;
  timeSavedMinutes: number;
  redFlagCount: number;
  cautionCount: number;
  greenFlagCount: number;
  totalFindings: number;
}

export interface TldrSummary {
  topRisks: Finding[];
  topProtections: Finding[];
  headline: string;
}

export interface AnalysisReport {
  id: string;
  title: string;
  rawText: string;
  analyzedAt: string;
  riskScore: number;
  starRating: number;
  grade: Grade;
  verdictLabel: string;
  verdictDescription: string;
  stats: AnalysisStats;
  readability: ReadabilityMetrics;
  categories: CategorySummary[];
  findings: Finding[];
  paragraphs: DocumentParagraph[];
  tldr: TldrSummary;
}

export interface HistoryEntry {
  id: string;
  title: string;
  analyzedAt: string;
  riskScore: number;
  grade: Grade;
  verdictLabel: string;
  wordCount: number;
  redFlagCount: number;
  cautionCount: number;
  greenFlagCount: number;
  rawText: string;
}

export interface SamplePolicy {
  id: string;
  name: string;
  appType: string;
  expectedGrade: Grade;
  tagline: string;
  content: string;
}
