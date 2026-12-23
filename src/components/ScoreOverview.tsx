import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ShieldAlert,
} from 'lucide-react';
import { AnalysisReport, CategoryId, Finding } from '../engine/types';
import { StarRating } from './StarRating';

interface ScoreOverviewProps {
  report: AnalysisReport;
  copied: boolean;
  activeCategory: CategoryId | 'all';
  onCopyReport: () => void;
  onDownloadMarkdown: () => void;
  onDownloadText: () => void;
  onJumpToFinding: (finding: Finding) => void;
  onSelectCategory: (categoryId: CategoryId | 'all') => void;
}

function getScorePalette(score: number) {
  if (score <= 29) {
    return {
      stroke: '#10B981',
      text: 'text-emerald-700 dark:text-emerald-400',
      subtleBg: 'bg-emerald-50 dark:bg-emerald-950/40',
      border: 'border-emerald-200 dark:border-emerald-800/70',
      bar: 'bg-emerald-500',
    };
  }
  if (score <= 59) {
    return {
      stroke: '#F59E0B',
      text: 'text-amber-700 dark:text-amber-400',
      subtleBg: 'bg-amber-50 dark:bg-amber-950/40',
      border: 'border-amber-200 dark:border-amber-800/70',
      bar: 'bg-amber-500',
    };
  }
  return {
    stroke: '#EF4444',
    text: 'text-red-700 dark:text-red-400',
    subtleBg: 'bg-red-50 dark:bg-red-950/40',
    border: 'border-red-200 dark:border-red-800/70',
    bar: 'bg-red-500',
  };
}

export const ScoreOverview: React.FC<ScoreOverviewProps> = ({
  report,
  copied,
  activeCategory,
  onCopyReport,
  onDownloadMarkdown,
  onDownloadText,
  onJumpToFinding,
  onSelectCategory,
}) => {
  const palette = getScorePalette(report.riskScore);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0.03, report.riskScore / 100);
  const strokeDashoffset = circumference * (1 - progress);

  const populatedCategories = report.categories.filter((c) => c.count > 0);
  const maxAbsContribution = Math.max(
    10,
    ...populatedCategories.map((c) => Math.abs(c.scoreContribution))
  );

  return (
    <section className="space-y-6" aria-label="Risk score and summary">
      {/* Header Title + Export Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 truncate">
            {report.title}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono-num">{report.stats.wordCount.toLocaleString()} words</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">~{report.stats.estimatedReadMinutes} min manual read</span>
            {report.stats.timeSavedMinutes > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  Saved ~{report.stats.timeSavedMinutes} min
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onCopyReport}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Copied TL;DR
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy TL;DR
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onDownloadMarkdown}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Download Markdown report"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            .md
          </button>
          <button
            type="button"
            onClick={onDownloadText}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Download plain-text report"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            .txt
          </button>
        </div>
      </div>

      {/* Main Score & Verdict Surface */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1322]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          {/* Circular Gauge */}
          <div className="relative flex h-[108px] w-[108px] shrink-0 items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 104 104" aria-hidden="true">
              <circle
                cx="52"
                cy="52"
                r={radius}
                fill="none"
                strokeWidth="9"
                className="stroke-slate-100 dark:stroke-slate-800"
              />
              <circle
                cx="52"
                cy="52"
                r={radius}
                fill="none"
                stroke={palette.stroke}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`font-mono-num text-2xl font-bold leading-none ${palette.text}`}>
                {report.riskScore}
              </span>
              <span className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                risk / 100
              </span>
            </div>
          </div>

          {/* Verdict Details */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`rounded-md border px-2.5 py-0.5 font-mono-num text-sm font-bold ${palette.subtleBg} ${palette.border} ${palette.text}`}
              >
                Grade {report.grade}
              </span>
              <StarRating rating={report.starRating} size="md" />
              <span className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                {report.verdictLabel}
              </span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {report.verdictDescription}
            </p>

            {/* Flat Flag Counts */}
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800/80">
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <ShieldAlert className="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
                <span className="font-mono-num font-semibold text-red-700 dark:text-red-400">
                  {report.stats.redFlagCount}
                </span>
                <span>Red {report.stats.redFlagCount === 1 ? 'flag' : 'flags'}</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-400">
                  {report.stats.cautionCount}
                </span>
                <span>Caution</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                  {report.stats.greenFlagCount}
                </span>
                <span>Green {report.stats.greenFlagCount === 1 ? 'flag' : 'flags'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Readability Bar */}
        <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800/80 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="font-semibold">{report.readability.label}</span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span className="font-mono-num text-slate-500 dark:text-slate-400">
              FK Grade {report.readability.fleschKincaidGrade}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span className="font-mono-num text-slate-500 dark:text-slate-400">
              {report.readability.avgWordsPerSentence} words/sentence
            </span>
          </div>
          <span className="text-slate-500 dark:text-slate-400">
            Ease: <span className="font-mono-num font-medium text-slate-700 dark:text-slate-200">{report.readability.fleschReadingEase}/100</span>
          </span>
        </div>
        {report.readability.isLegaleseHeavy && (
          <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-400">
            {report.readability.description}
          </p>
        )}
      </div>

      {/* TL;DR Summary Block (hairline separated, no nested cards) */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1322]">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
            TL;DR Summary
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click an item to jump to clause
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {report.tldr.headline}
        </p>

        {report.tldr.topRisks.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold text-red-700 dark:text-red-400">
              Biggest risks to know
            </p>
            <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800/80">
              {report.tldr.topRisks.map((finding) => (
                <li key={finding.id}>
                  <button
                    type="button"
                    onClick={() => onJumpToFinding(finding)}
                    className="flex w-full items-start gap-2.5 py-2.5 text-left transition-colors hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 rounded-md dark:hover:text-white"
                  >
                    {finding.severity === 'critical' ? (
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-500" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {finding.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {finding.explanation}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {report.tldr.topProtections.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800/80">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Good protections spotted
            </p>
            <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800/80">
              {report.tldr.topProtections.map((finding) => (
                <li key={finding.id}>
                  <button
                    type="button"
                    onClick={() => onJumpToFinding(finding)}
                    className="flex w-full items-start gap-2.5 py-2.5 text-left transition-colors hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 rounded-md dark:hover:text-white"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {finding.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {finding.explanation}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {report.tldr.topRisks.length === 0 && report.tldr.topProtections.length === 0 && (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Try pasting the full Terms of Service or Privacy Policy including billing, data sharing, and legal sections.
          </p>
        )}
      </div>

      {/* Category Breakdown Bars */}
      {populatedCategories.length > 0 && (
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#0D1322]">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
              Category breakdown
            </h3>
            {activeCategory !== 'all' && (
              <button
                type="button"
                onClick={() => onSelectCategory('all')}
                className="text-xs font-medium text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900 dark:text-slate-400 dark:decoration-slate-600 dark:hover:text-slate-100"
              >
                Show all
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {populatedCategories.map((cat) => {
              const isSelected = activeCategory === cat.id;
              const widthPct = Math.max(8, Math.round((Math.abs(cat.scoreContribution) / maxAbsContribution) * 100));
              const barColor = cat.isPositive
                ? 'bg-emerald-500'
                : cat.criticalCount > 0
                ? 'bg-red-500'
                : 'bg-amber-500';
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(isSelected ? 'all' : cat.id)}
                  className={`block w-full rounded-lg px-2 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                    isSelected
                      ? 'bg-slate-100 dark:bg-slate-800/80'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {cat.name}
                    </span>
                    <span className="flex items-center gap-2 font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                      <span>{cat.count} {cat.count === 1 ? 'hit' : 'hits'}</span>
                      <span className={cat.isPositive ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-700 dark:text-slate-300 font-medium'}>
                        {cat.scoreContribution > 0 ? `+${cat.scoreContribution}` : cat.scoreContribution}
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${widthPct}%`, transition: 'width 400ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
