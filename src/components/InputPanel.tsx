import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Eye,
  FileText,
  RotateCcw,
  Search,
  Upload,
  XCircle,
} from 'lucide-react';
import { analyzeDocument, estimateReadingStats } from '../engine/analyser';
import { CLAUSE_RULES } from '../engine/rules';
import { SAMPLE_POLICIES } from '../data/samplePolicies';
import { AnalysisReport, Finding, Grade, SamplePolicy, Severity } from '../engine/types';
import { BrandMark } from './BrandMark';
import { StarRating } from './StarRating';

interface InputPanelProps {
  text: string;
  title: string;
  onTextChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onAnalyze: (overrideText?: string, overrideTitle?: string) => void;
  onOpenHowItWorks: () => void;
  onNotify: (message: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const GRADE_BADGE_STYLE: Record<Grade, string> = {
  A: 'bg-[#1E8E4E] text-white',
  B: 'bg-[#4D9A2A] text-white',
  C: 'bg-[#C48315] text-white',
  D: 'bg-[#C85A17] text-white',
  F: 'bg-[#C42B2B] text-white',
};

const ROW_STYLE: Record<Severity, string> = {
  critical:
    'bg-red-50 text-red-950 dark:bg-[#3A1B1E] dark:text-[#F4D8D9]',
  caution:
    'bg-amber-50 text-amber-950 dark:bg-[#392D14] dark:text-[#F2E4C4]',
  positive:
    'bg-emerald-50 text-emerald-950 dark:bg-[#173524] dark:text-[#CDEBD9]',
};

const ROW_ICON_CLASS: Record<Severity, string> = {
  critical: 'text-red-600 dark:text-[#EF4444]',
  caution: 'text-amber-600 dark:text-[#F59E0B]',
  positive: 'text-emerald-600 dark:text-[#22C55E]',
};

const MONOGRAM_STYLE: Record<string, { abbr: string; cls: string }> = {
  'vaultnote-oss': { abbr: 'VN', cls: 'bg-[#1E8E4E] text-white' },
  'northstar-mail': { abbr: 'NS', cls: 'bg-[#2563EB] text-white' },
  'orbitsocial-typical': { abbr: 'OS', cls: 'bg-[#6366F1] text-white' },
  'streambox-plus': { abbr: 'SB', cls: 'bg-[#D97706] text-white' },
  'clouddrop-free': { abbr: 'CD', cls: 'bg-[#0891B2] text-white' },
  'flashpdf-predatory': { abbr: 'FP', cls: 'bg-[#DC2626] text-white' },
};

const GRADE_LEGEND: Array<{ grade: Grade; scoreRange: string; description: string }> = [
  {
    grade: 'A',
    scoreRange: '0–19',
    description: 'Terms treat you fairly, respect your privacy, and avoid hidden traps.',
  },
  {
    grade: 'B',
    scoreRange: '20–29',
    description: 'Mostly fair terms with only minor routine clauses worth glancing over.',
  },
  {
    grade: 'C',
    scoreRange: '30–44',
    description: 'Mixed terms — some user protections alongside clauses that need attention.',
  },
  {
    grade: 'D',
    scoreRange: '45–59',
    description: 'Uneven terms with multiple issues affecting billing, privacy, or your rights.',
  },
  {
    grade: 'F',
    scoreRange: '60–100',
    description: 'High-risk terms raising serious privacy, billing, or legal-rights concerns.',
  },
];

function getCardHighlights(report: AnalysisReport, limit = 5): Finding[] {
  const seenRules = new Set<string>();
  const unique: Finding[] = [];
  for (const f of report.findings) {
    if (seenRules.has(f.ruleId)) continue;
    seenRules.add(f.ruleId);
    unique.push(f);
  }
  const critical = unique.filter((f) => f.severity === 'critical');
  const caution = unique.filter((f) => f.severity === 'caution');
  const positive = unique.filter((f) => f.severity === 'positive');

  // Keep green flags prominent on Grade A/B policies, risks prominent otherwise
  if (report.grade === 'A' || report.grade === 'B') {
    return [...caution.slice(0, 2), ...positive, ...critical].slice(0, limit);
  }
  return [...critical, ...caution, ...positive].slice(0, limit);
}

function getSeverityIcon(severity: Severity) {
  if (severity === 'critical') return XCircle;
  if (severity === 'caution') return AlertCircle;
  return CheckCircle2;
}

export const InputPanel: React.FC<InputPanelProps> = ({
  text,
  title,
  onTextChange,
  onTitleChange,
  onAnalyze,
  onOpenHowItWorks,
  onNotify,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const liveStats = useMemo(() => estimateReadingStats(text), [text]);
  const isReady = text.trim().length >= 20;

  const liveBenchmark = useMemo(() => {
    if (!isReady) return null;
    const preview = analyzeDocument(text, title);
    return {
      stars: preview.starRating,
      grade: preview.grade,
      score: preview.riskScore,
      verdict: preview.verdictLabel,
    };
  }, [isReady, text, title]);

  const policyCards = useMemo(() => {
    return SAMPLE_POLICIES.map((sample) => {
      const report = analyzeDocument(sample.content, sample.name);
      return {
        sample,
        report,
        highlights: getCardHighlights(report, 5),
      };
    });
  }, []);

  const filteredCards = useMemo(() => {
    const q = (searchInput || activeSearch).trim().toLowerCase();
    if (!q) return policyCards;
    return policyCards.filter(({ sample, report, highlights }) => {
      return (
        sample.name.toLowerCase().includes(q) ||
        sample.appType.toLowerCase().includes(q) ||
        sample.tagline.toLowerCase().includes(q) ||
        `grade ${report.grade}`.toLowerCase().includes(q) ||
        highlights.some(
          (h) =>
            h.title.toLowerCase().includes(q) ||
            h.explanation.toLowerCase().includes(q)
        )
      );
    });
  }, [policyCards, searchInput, activeSearch]);

  const handleFile = (file: File) => {
    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.txt') && !ext.endsWith('.md') && !file.type.startsWith('text/')) {
      onNotify('Please drop a .txt or .md text document.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onNotify('File is too large. Please upload a text file under 2 MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content.trim()) {
        onNotify('That file appears to be empty.', 'error');
        return;
      }
      const cleanName = file.name.replace(/\.(txt|md)$/i, '').replace(/[-_]+/g, ' ');
      onTitleChange(cleanName);
      onTextChange(content.slice(0, 250_000));
      onNotify(`Loaded "${file.name}" locally.`, 'success');
    };
    reader.onerror = () => {
      onNotify('Could not read that file in your browser.', 'error');
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handlePasteClipboard = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (!clipText.trim()) {
        onNotify('Your clipboard is empty.', 'neutral');
        return;
      }
      onTextChange(clipText.slice(0, 250_000));
      onNotify('Pasted from clipboard.', 'success');
    } catch {
      onNotify('Paste with Ctrl/Cmd + V.', 'error');
    }
  };

  const handleLoadIntoScanner = (sample: SamplePolicy) => {
    onTitleChange(sample.name);
    onTextChange(sample.content);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => textareaRef.current?.focus(), 250);
    onNotify(`Loaded "${sample.name}" into scanner.`, 'neutral');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && isReady) {
      e.preventDefault();
      e.stopPropagation();
      onAnalyze();
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6 lg:pt-12 animate-panel-enter">
      {/* Centered Hero Lockup (mirrors reference screenshot, zero images) */}
      <section className="mx-auto max-w-2xl text-center">
        <div className="inline-flex items-center justify-center gap-4">
          <BrandMark size="lg" />
          <div className="text-left">
            <h1 className="font-display text-3xl font-extrabold leading-[1.06] tracking-tight text-slate-900 dark:text-white sm:text-[42px]">
              ClearTerms
            </h1>
            <p className="mt-0.5 font-display text-lg font-medium leading-tight text-slate-500 dark:text-slate-300 sm:text-[22px]">
              Read Before You Agree
            </p>
          </div>
        </div>

        <p className="mx-auto mt-5 max-w-xl text-base font-medium leading-relaxed text-slate-800 dark:text-slate-100 sm:text-[17px]">
          “I have read and agree to the Terms” is the biggest lie on the web. ClearTerms flags hidden risks locally in your browser.
        </p>

        <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
          Runs locally <span aria-hidden="true" className="mx-1.5">·</span> Nothing uploaded <span aria-hidden="true" className="mx-1.5">·</span> Open source
        </p>
      </section>

      {/* Compact Local Scanner Input */}
      <section id="scanner" className="mx-auto mt-8 max-w-3xl scroll-mt-20">
        <div
          className={`overflow-hidden rounded-xl border bg-white transition-colors dark:bg-[#202024] ${
            isDragging
              ? 'border-[#3B82F6] ring-2 ring-[#3B82F6]/25'
              : 'border-slate-200 dark:border-[#32323A]'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDragging) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setIsDragging(false);
            }
          }}
          onDrop={handleDrop}
        >
          {/* Toolbar */}
          <div className="flex flex-col gap-2.5 border-b border-slate-200/80 bg-slate-50/70 px-4 py-2.5 dark:border-[#2E2E35] dark:bg-[#1A1A1E] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <input
                type="text"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                placeholder="Document title (optional)"
                aria-label="Document label"
                maxLength={120}
                className="w-full min-w-0 max-w-xs bg-transparent text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-[#3A3A42] dark:bg-[#2A2A30] dark:text-slate-200 dark:hover:bg-[#34343C]"
              >
                <Upload className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                Upload
              </button>
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-[#3A3A42] dark:bg-[#2A2A30] dark:text-slate-200 dark:hover:bg-[#34343C]"
              >
                <ClipboardPaste className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                Paste
              </button>
              {text.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onTextChange('');
                    onTitleChange('');
                  }}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap dark:text-slate-400 dark:hover:bg-[#2E2E35] dark:hover:text-white"
                  aria-label="Clear text"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Compact Textarea */}
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Paste Terms of Service, Privacy Policy, or drop a .txt / .md file."
              aria-label="Terms and Conditions or Privacy Policy text"
              rows={3}
              maxLength={250_000}
              className="subtle-scroll w-full min-h-[84px] max-h-[320px] resize-y bg-transparent px-4 py-3.5 text-[14.5px] leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {isDragging && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-blue-50/85 backdrop-blur-[1px] dark:bg-[#1B2A47]/85">
                <Upload className="mb-1.5 h-6 w-6 text-[#3B82F6]" aria-hidden="true" />
                <p className="text-sm font-semibold text-blue-900 dark:text-blue-100">
                  Release to load document locally
                </p>
              </div>
            )}
          </div>

          {/* Footer with Live Star Benchmark & Action Button */}
          <div className="flex flex-col gap-3 border-t border-slate-200/80 bg-slate-50/70 px-4 py-2.5 dark:border-[#2E2E35] dark:bg-[#1A1A1E] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              {liveBenchmark ? (
                <>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono-num text-[11px] font-bold ${
                      GRADE_BADGE_STYLE[liveBenchmark.grade]
                    }`}
                  >
                    Grade {liveBenchmark.grade}
                  </span>
                  <StarRating rating={liveBenchmark.stars} size="sm" />
                  <span className="font-mono-num text-slate-700 dark:text-slate-200">
                    {liveBenchmark.score}/100 risk
                  </span>
                </>
              ) : (
                <>
                  <StarRating rating={0} size="sm" showValue={false} muted />
                  <span className="font-mono-num text-slate-600 dark:text-slate-300">
                    {liveStats.wordCount.toLocaleString()} words
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{liveStats.estimatedReadMinutes} min read</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <span className="hidden text-xs text-slate-400 dark:text-slate-500 sm:inline whitespace-nowrap">
                <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono-num text-[11px] text-slate-600 dark:border-[#3A3A42] dark:bg-[#2A2A30] dark:text-slate-300">
                  ⌘/Ctrl + Enter
                </kbd>
              </span>
              <button
                type="button"
                disabled={!isReady}
                onClick={() => onAnalyze()}
                className="inline-flex min-h-[36px] w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 dark:focus-visible:ring-offset-[#1A1A1E] sm:w-auto"
              >
                Analyse Policy
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Centered Search Bar (mirrors reference screenshot) */}
      <section id="sample-policies" className="mt-10 scroll-mt-20">
        <form
          onSubmit={handleSearchSubmit}
          className="mx-auto flex max-w-xl items-center gap-2.5"
          role="search"
          aria-label="Filter sample policies"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (!e.target.value.trim()) setActiveSearch('');
              }}
              placeholder="Search sample policies or clauses..."
              aria-label="Search sample policies"
              className="h-10 w-full rounded-full border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#3B82F6] focus:outline-none dark:border-[#3A3A42] dark:bg-[#1C1C1F] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#3B82F6]"
            />
          </div>
          <button
            type="submit"
            className="h-10 rounded-full bg-[#3B82F6] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] whitespace-nowrap shrink-0"
          >
            Search
          </button>
        </form>

        {/* 2-Column Service / Policy Grade Cards Grid */}
        {filteredCards.length === 0 ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-[#2E2E35] dark:bg-[#202024]">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No sample policies matched “{searchInput}”
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try searching for a grade (e.g. Grade A), billing, encryption, or AI training.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setActiveSearch('');
              }}
              className="mt-4 rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB]"
            >
              Show all sample policies
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredCards.map(({ sample, report, highlights }) => {
              const mono = MONOGRAM_STYLE[sample.id] ?? {
                abbr: sample.name.slice(0, 2).toUpperCase(),
                cls: 'bg-[#3B82F6] text-white',
              };
              const shortTitle = sample.name
                .replace(/\s*(Terms of Service|Terms & Privacy|Subscriber Terms|Storage Policy|Privacy Policy|EULA & Billing Terms)\s*/i, '')
                .trim();

              return (
                <article
                  key={sample.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors dark:border-[#2E2E35] dark:bg-[#202024]"
                >
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-[#2E2E35]">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md font-display text-xs font-bold tracking-wide ${mono.cls}`}
                        aria-hidden="true"
                      >
                        {mono.abbr}
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-base font-bold text-slate-900 dark:text-white">
                          {shortTitle || sample.name}
                        </h2>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {sample.appType} <span aria-hidden="true">·</span>{' '}
                          <span className="font-mono-num">{report.starRating.toFixed(1)}/5★</span>{' '}
                          <span aria-hidden="true">·</span>{' '}
                          <span className="font-mono-num">{report.riskScore}/100 risk</span>
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-md px-2.5 py-1 font-display text-xs font-bold whitespace-nowrap ${
                        GRADE_BADGE_STYLE[report.grade]
                      }`}
                    >
                      Grade {report.grade}
                    </span>
                  </div>

                  {/* Stacked Color-Tinted Clause Rows (signature ToS;DR look) */}
                  <ul className="flex-1 divide-y divide-slate-200/70 dark:divide-[#141416]/50">
                    {highlights.map((finding) => {
                      const Icon = getSeverityIcon(finding.severity);
                      return (
                        <li
                          key={finding.id}
                          className={`flex items-start gap-2.5 px-4 py-2.5 text-[12.5px] leading-snug ${
                            ROW_STYLE[finding.severity]
                          }`}
                        >
                          <Icon
                            className={`mt-0.5 h-4 w-4 shrink-0 ${ROW_ICON_CLASS[finding.severity]}`}
                            aria-hidden="true"
                          />
                          <span>{finding.explanation}</span>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Dual Footer Action Buttons */}
                  <div className="grid grid-cols-2 gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-[#2E2E35] dark:bg-[#1C1C20]">
                    <button
                      type="button"
                      onClick={() => onAnalyze(sample.content, sample.name)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      View Details
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadIntoScanner(sample)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 whitespace-nowrap dark:border-[#3A3A42] dark:bg-[#2C2C32] dark:text-slate-200 dark:hover:bg-[#383840]"
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Load Policy
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="mt-4 text-center text-[11px] text-slate-500 dark:text-slate-500">
          Illustrative sample policies graded live in your browser with {CLAUSE_RULES.length} deterministic rules — no data leaves your device.
        </p>
      </section>

      {/* Bottom "How it works" Section Card (mirrors reference screenshot) */}
      <section className="mt-10 rounded-xl border border-slate-200 bg-white p-6 dark:border-[#2E2E35] dark:bg-[#202024] sm:p-8">
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          How it works
        </h2>
        <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            ClearTerms scans Terms of Service and Privacy Policies directly in your browser using transparent TypeScript pattern rules — no servers, no uploads, and no black-box AI.
          </p>
          <p>
            Each clause is matched for red flags, cautions, and user-friendly protections (with negation guards so “we do not sell your data” scores as a green flag), then combined into a 0–100 risk score and Grade A to F.
          </p>
        </div>

        <ul className="mt-5 space-y-2 text-sm text-slate-700 dark:text-slate-200">
          {GRADE_LEGEND.map((item) => (
            <li key={item.grade} className="flex flex-wrap items-baseline gap-2.5">
              <span
                className={`inline-flex min-w-[66px] items-center justify-center rounded px-2 py-0.5 font-display text-xs font-bold ${
                  GRADE_BADGE_STYLE[item.grade]
                }`}
              >
                Grade {item.grade}
              </span>
              <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                {item.scoreRange}
              </span>
              <span className="text-slate-600 dark:text-slate-300">— {item.description}</span>
            </li>
          ))}
        </ul>

        <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
          Want to inspect every category, weight, and public regulatory reference (FTC, CFPB, CPPA, GDPR, ICO, DPDP)?{' '}
          <button
            type="button"
            onClick={onOpenHowItWorks}
            className="font-medium text-[#3B82F6] underline decoration-[#3B82F6]/40 underline-offset-2 hover:text-[#2563EB] dark:hover:text-blue-400"
          >
            View full methodology
          </button>
          .
        </p>
      </section>
    </div>
  );
};
