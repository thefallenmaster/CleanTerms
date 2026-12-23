import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { CATEGORY_META } from '../engine/rules';
import { CategoryId, Finding, Severity } from '../engine/types';

interface FindingsListProps {
  findings: Finding[];
  activeSeverity: Severity | 'all';
  activeCategory: CategoryId | 'all';
  selectedSentenceId: string | null;
  onSeverityChange: (severity: Severity | 'all') => void;
  onCategoryChange: (category: CategoryId | 'all') => void;
  onSelectFinding: (finding: Finding) => void;
}

const SEVERITY_STYLES: Record<
  Severity,
  {
    label: string;
    icon: React.FC<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
    badge: string;
    ring: string;
  }
> = {
  critical: {
    label: 'Red Flag',
    icon: ShieldAlert,
    badge: 'text-red-700 bg-red-50 border-red-200 dark:text-red-300 dark:bg-red-950/50 dark:border-red-800/70',
    ring: 'border-red-300 bg-red-50/30 dark:border-red-700/80 dark:bg-red-950/20',
  },
  caution: {
    label: 'Caution',
    icon: AlertTriangle,
    badge: 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/50 dark:border-amber-800/70',
    ring: 'border-amber-300 bg-amber-50/30 dark:border-amber-700/80 dark:bg-amber-950/20',
  },
  positive: {
    label: 'Green Flag',
    icon: CheckCircle2,
    badge: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/50 dark:border-emerald-800/70',
    ring: 'border-emerald-300 bg-emerald-50/30 dark:border-emerald-700/80 dark:bg-emerald-950/20',
  },
};

export const FindingsList: React.FC<FindingsListProps> = ({
  findings,
  activeSeverity,
  activeCategory,
  selectedSentenceId,
  onSeverityChange,
  onCategoryChange,
  onSelectFinding,
}) => {
  const [query, setQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const counts = useMemo(
    () => ({
      all: findings.length,
      critical: findings.filter((f) => f.severity === 'critical').length,
      caution: findings.filter((f) => f.severity === 'caution').length,
      positive: findings.filter((f) => f.severity === 'positive').length,
    }),
    [findings]
  );

  const presentCategories = useMemo(() => {
    const ids = new Set(findings.map((f) => f.categoryId));
    return CATEGORY_META.filter((c) => ids.has(c.id));
  }, [findings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return findings.filter((f) => {
      if (activeSeverity !== 'all' && f.severity !== activeSeverity) return false;
      if (activeCategory !== 'all' && f.categoryId !== activeCategory) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.explanation.toLowerCase().includes(q) ||
        f.categoryName.toLowerCase().includes(q) ||
        f.sentenceText.toLowerCase().includes(q)
      );
    });
  }, [findings, activeSeverity, activeCategory, query]);

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const severityTabs: Array<{ id: Severity | 'all'; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'critical', label: 'Red Flags', count: counts.critical },
    { id: 'caution', label: 'Caution', count: counts.caution },
    { id: 'positive', label: 'Green Flags', count: counts.positive },
  ];

  return (
    <section className="space-y-4" aria-label="Detected clauses and findings">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
          Clause breakdown
        </h3>
        <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
          {filtered.length} of {findings.length} shown
        </span>
      </div>

      {/* Interactive Severity Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900/70">
        {severityTabs.map((tab) => {
          const isActive = activeSeverity === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSeverityChange(tab.id)}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#111827] dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono-num text-[11px] opacity-75">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Category Filter Buttons */}
      {presentCategories.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onCategoryChange('all')}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeCategory === 'all'
                ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-600 dark:bg-blue-600 dark:text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-[#0D1322] dark:text-slate-300 dark:hover:border-slate-600'
            }`}
          >
            All categories
          </button>
          {presentCategories.map((cat) => {
            const isSelected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onCategoryChange(isSelected ? 'all' : cat.id)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-600 dark:bg-blue-600 dark:text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-[#0D1322] dark:text-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {cat.shortLabel}
              </button>
            );
          })}
        </div>
      )}

      {/* Quick Search */}
      {findings.length > 0 && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter clauses by keyword (e.g., refund, AI, arbitration)..."
            aria-label="Filter findings"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none dark:border-slate-800 dark:bg-[#0D1322] dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:border-slate-600"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Findings List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-[#0D1322]">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No matching clauses found
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {findings.length === 0
              ? 'This text did not trigger any red-flag or protection rules.'
              : 'Try clearing your active filter or search term.'}
          </p>
          {(activeSeverity !== 'all' || activeCategory !== 'all' || query) && (
            <button
              type="button"
              onClick={() => {
                onSeverityChange('all');
                onCategoryChange('all');
                setQuery('');
              }}
              className="mt-3 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((finding) => {
            const meta = SEVERITY_STYLES[finding.severity];
            const Icon = meta.icon;
            const isSelected = selectedSentenceId === finding.sentenceId;
            const isExpanded = expandedIds.has(finding.id) || isSelected;

            return (
              <div
                key={finding.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectFinding(finding)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectFinding(finding);
                  }
                }}
                className={`cursor-pointer rounded-xl border p-4 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                  isSelected
                    ? meta.ring
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#0D1322] dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-medium ${meta.badge}`}
                      >
                        <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {meta.label}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {finding.categoryName}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="font-mono-num text-slate-500 dark:text-slate-400">
                        {finding.weight > 0 ? `+${finding.weight}` : finding.weight} pts
                      </span>
                    </div>

                    <h4 className="mt-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {finding.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {finding.explanation}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => toggleExpand(finding.id, e)}
                    aria-expanded={isExpanded}
                    aria-label={isExpanded ? 'Hide clause details' : 'Show clause details'}
                    className="mt-0.5 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800/80">
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Why this matters:{' '}
                      </span>
                      <span className="leading-relaxed text-slate-600 dark:text-slate-400">
                        {finding.whyItMatters}
                      </span>
                    </div>
                    {finding.regulatoryRefs.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-stone-500 dark:text-slate-400">
                        <span className="font-semibold text-blue-700 dark:text-blue-400">
                          Public law reference:
                        </span>
                        <span>{finding.regulatoryRefs.join(' · ')}</span>
                      </div>
                    )}
                    <blockquote className="rounded-lg border border-slate-200/80 bg-slate-50/90 px-3 py-2 italic leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
                      “{finding.sentenceText}”
                    </blockquote>
                    <div className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                      <span>Highlighted in document</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
