import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText, ShieldAlert, X } from 'lucide-react';
import { AnalysisReport, DocumentSentence, Severity } from '../engine/types';

interface HighlightedDocumentProps {
  report: AnalysisReport;
  highlightedSentenceId: string | null;
  highlightToken: number;
  onSelectSentence: (sentence: DocumentSentence) => void;
}

const HIGHLIGHT_CLASSES: Record<Severity, string> = {
  critical:
    'bg-red-100/80 text-slate-950 decoration-red-400/70 underline decoration-1 underline-offset-[3px] hover:bg-red-200/80 dark:bg-red-950/60 dark:text-red-50 dark:decoration-red-500/70 dark:hover:bg-red-900/60',
  caution:
    'bg-amber-100/80 text-slate-950 decoration-amber-400/80 underline decoration-1 underline-offset-[3px] hover:bg-amber-200/80 dark:bg-amber-950/55 dark:text-amber-50 dark:decoration-amber-500/70 dark:hover:bg-amber-900/55',
  positive:
    'bg-emerald-100/75 text-slate-950 decoration-emerald-500/70 underline decoration-1 underline-offset-[3px] hover:bg-emerald-200/75 dark:bg-emerald-950/50 dark:text-emerald-50 dark:decoration-emerald-500/70 dark:hover:bg-emerald-900/50',
};

const PULSE_CLASSES: Record<Severity, string> = {
  critical: 'clause-pulse-critical ring-2 ring-red-500/60',
  caution: 'clause-pulse-caution ring-2 ring-amber-500/60',
  positive: 'clause-pulse-positive ring-2 ring-emerald-500/60',
};

const SEVERITY_META: Record<
  Severity,
  {
    label: string;
    icon: React.FC<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
    textClass: string;
    dotBg: string;
  }
> = {
  critical: {
    label: 'Red Flag',
    icon: ShieldAlert,
    textClass: 'text-red-700 dark:text-red-400',
    dotBg: 'bg-red-100 dark:bg-red-950/70',
  },
  caution: {
    label: 'Caution',
    icon: AlertTriangle,
    textClass: 'text-amber-700 dark:text-amber-400',
    dotBg: 'bg-amber-100 dark:bg-amber-950/70',
  },
  positive: {
    label: 'Green Flag',
    icon: CheckCircle2,
    textClass: 'text-emerald-700 dark:text-emerald-400',
    dotBg: 'bg-emerald-100 dark:bg-emerald-950/70',
  },
};

export const HighlightedDocument: React.FC<HighlightedDocumentProps> = ({
  report,
  highlightedSentenceId,
  highlightToken,
  onSelectSentence,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sentenceRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const [pulsingId, setPulsingId] = useState<string | null>(null);
  const [hoveredSentence, setHoveredSentence] = useState<DocumentSentence | null>(null);
  const [pinnedSentence, setPinnedSentence] = useState<DocumentSentence | null>(null);

  const activeTooltipSentence = pinnedSentence ?? hoveredSentence;

  useEffect(() => {
    setPinnedSentence(null);
    setHoveredSentence(null);
    setPulsingId(null);
  }, [report.id]);

  useEffect(() => {
    if (!highlightedSentenceId) return;
    const node = sentenceRefs.current.get(highlightedSentenceId);
    if (!node) return;

    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setPulsingId(highlightedSentenceId);

    // Find and briefly pin tooltip if user navigated from findings list
    for (const p of report.paragraphs) {
      const found = p.sentences.find((s) => s.id === highlightedSentenceId);
      if (found && found.findings.length > 0) {
        setPinnedSentence(found);
        break;
      }
    }

    const timer = window.setTimeout(() => {
      setPulsingId((current) => (current === highlightedSentenceId ? null : current));
    }, 2200);

    return () => window.clearTimeout(timer);
  }, [highlightedSentenceId, highlightToken, report.paragraphs]);

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200/90 bg-white dark:border-[#2E2E35] dark:bg-[#202024]">
      {/* Viewer Header & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            Annotated Document
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-red-200 ring-1 ring-red-400/70 dark:bg-red-900 dark:ring-red-500/70" aria-hidden="true" />
            Red Flag
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-200 ring-1 ring-amber-400/80 dark:bg-amber-900 dark:ring-amber-500/70" aria-hidden="true" />
            Caution
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-200 ring-1 ring-emerald-500/70 dark:bg-emerald-900 dark:ring-emerald-500/70" aria-hidden="true" />
            Green Flag
          </span>
        </div>
      </div>

      {/* Relative body wrapper so hover tooltip never shifts text underneath the cursor */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Sleek Overlay Inspection Bar when hovering or tapping a flagged clause */}
      {activeTooltipSentence && activeTooltipSentence.findings.length > 0 && (
        <div
          className={`animate-panel-enter absolute inset-x-0 top-0 z-20 border-b border-slate-200/90 bg-slate-50/95 px-5 py-3 shadow-sm backdrop-blur-sm dark:border-[#2E2E35] dark:bg-[#1C1C1F]/95 ${
            pinnedSentence ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-2">
              {activeTooltipSentence.findings.slice(0, 2).map((finding) => {
                const meta = SEVERITY_META[finding.severity];
                const Icon = meta.icon;
                return (
                  <div key={finding.id} className="flex items-start gap-2.5">
                    <span className={`mt-0.5 rounded-md p-1 shrink-0 ${meta.dotBg}`}>
                      <Icon className={`h-3.5 w-3.5 ${meta.textClass}`} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {finding.categoryName}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                        {finding.explanation}
                      </p>
                    </div>
                  </div>
                );
              })}
              {activeTooltipSentence.findings.length > 2 && (
                <p className="pl-8 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  +{activeTooltipSentence.findings.length - 2} more {activeTooltipSentence.findings.length - 2 === 1 ? 'note' : 'notes'} on this clause
                </p>
              )}
            </div>

            {pinnedSentence && (
              <button
                type="button"
                onClick={() => setPinnedSentence(null)}
                aria-label="Dismiss clause tooltip"
                className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 shrink-0"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scrollable Document Body */}
      <div
        ref={containerRef}
        className="subtle-scroll flex-1 overflow-y-auto scroll-pt-28 px-5 py-6 sm:px-8 sm:py-8"
      >
        <article className="mx-auto max-w-prose space-y-5 text-[15px] leading-[1.78] text-slate-700 dark:text-slate-300">
          {report.paragraphs.map((paragraph) => {
            if (paragraph.isHeading) {
              return (
                <h3
                  key={paragraph.index}
                  className="font-display pt-3 first:pt-0 text-base font-bold tracking-tight text-slate-900 dark:text-slate-100"
                >
                  {paragraph.rawText.replace(/^#+\s*/, '')}
                </h3>
              );
            }

            return (
              <p key={paragraph.index} className="whitespace-pre-wrap">
                {paragraph.sentences.map((sentence, idx) => {
                  const hasFindings = sentence.findings.length > 0 && sentence.dominantSeverity !== null;
                  const isPulsing = pulsingId === sentence.id;
                  const isPinned = pinnedSentence?.id === sentence.id;

                  if (!hasFindings || !sentence.dominantSeverity) {
                    return (
                      <React.Fragment key={sentence.id}>
                        <span>{sentence.text}</span>
                        {idx < paragraph.sentences.length - 1 ? ' ' : ''}
                      </React.Fragment>
                    );
                  }

                  const sev = sentence.dominantSeverity;
                  const primary = sentence.findings[0];

                  return (
                    <React.Fragment key={sentence.id}>
                      <span
                        ref={(el) => {
                          if (el) sentenceRefs.current.set(sentence.id, el);
                          else sentenceRefs.current.delete(sentence.id);
                        }}
                        role="button"
                        tabIndex={0}
                        title={`${SEVERITY_META[sev].label} (${primary.categoryName}): ${primary.explanation}`}
                        onMouseEnter={() => setHoveredSentence(sentence)}
                        onMouseLeave={() =>
                          setHoveredSentence((curr) => (curr?.id === sentence.id ? null : curr))
                        }
                        onFocus={() => setHoveredSentence(sentence)}
                        onBlur={() =>
                          setHoveredSentence((curr) => (curr?.id === sentence.id ? null : curr))
                        }
                        onClick={() => {
                          setPinnedSentence((curr) => (curr?.id === sentence.id ? null : sentence));
                          onSelectSentence(sentence);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setPinnedSentence(sentence);
                            onSelectSentence(sentence);
                          }
                        }}
                        className={`cursor-pointer rounded-[4px] px-[3px] py-[1px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${
                          HIGHLIGHT_CLASSES[sev]
                        } ${isPulsing ? PULSE_CLASSES[sev] : isPinned ? 'ring-1 ring-slate-400/70 dark:ring-slate-500/70' : ''}`}
                      >
                        {sentence.text}
                      </span>
                      {idx < paragraph.sentences.length - 1 ? ' ' : ''}
                    </React.Fragment>
                  );
                })}
              </p>
            );
          })}
        </article>

        <div className="mx-auto mt-10 max-w-prose border-t border-slate-100 pt-4 text-xs text-slate-400 dark:border-slate-800/80 dark:text-slate-500">
          Hover or tap any highlighted clause above to see its plain-English translation.
        </div>
      </div>
      </div>
    </div>
  );
};
