import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  ClipboardPaste,
  FileText,
  Lock,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { analyzeDocument, estimateReadingStats } from '../engine/analyser';
import { SAMPLE_POLICIES } from '../data/samplePolicies';
import { SamplePolicy } from '../engine/types';
import { RegulatoryDirectory } from './RegulatoryDirectory';
import { StarRating } from './StarRating';

interface InputPanelProps {
  text: string;
  title: string;
  onTextChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onAnalyze: (overrideText?: string, overrideTitle?: string) => void;
  onNotify: (message: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const GRADE_CHIP: Record<string, string> = {
  A: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/50 dark:border-emerald-800/70',
  B: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/50 dark:border-emerald-800/70',
  C: 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/50 dark:border-amber-800/70',
  D: 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-950/50 dark:border-amber-800/70',
  F: 'text-red-700 bg-red-50 border-red-200 dark:text-red-300 dark:bg-red-950/50 dark:border-red-800/70',
};

export const InputPanel: React.FC<InputPanelProps> = ({
  text,
  title,
  onTextChange,
  onTitleChange,
  onAnalyze,
  onNotify,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      red: preview.stats.redFlagCount,
      caution: preview.stats.cautionCount,
      green: preview.stats.greenFlagCount,
    };
  }, [isReady, text, title]);

  const sampleMeta = useMemo(() => {
    const map: Record<string, { stars: number; score: number }> = {};
    for (const s of SAMPLE_POLICIES) {
      const r = analyzeDocument(s.content, s.name);
      map[s.id] = { stars: r.starRating, score: r.riskScore };
    }
    return map;
  }, []);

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

  const handleSelectSample = (sample: SamplePolicy) => {
    onTitleChange(sample.name);
    onTextChange(sample.content);
    onAnalyze(sample.content, sample.name);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && isReady) {
      e.preventDefault();
      e.stopPropagation();
      onAnalyze();
    }
  };

  return (
    <div className="mx-auto max-w-[1380px] px-4 pb-12 pt-6 sm:px-6 lg:pt-8 animate-panel-enter">
      {/* Compact Executive Title Row */}
      <div className="mb-6 flex flex-col gap-3 border-b border-slate-200/80 pb-5 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
            Terms &amp; Policy Scanner
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Identify high-risk clauses, billing traps, and privacy commitments before agreeing.
          </p>
        </div>

        <div className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Lock className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          <span className="whitespace-nowrap">Runs locally · Nothing uploaded · Open source</span>
        </div>
      </div>

      {/* Professional 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        {/* Left: Primary Document Input Canvas */}
        <div
          className={`overflow-hidden rounded-xl border bg-white transition-colors dark:bg-[#0D1322] ${
            isDragging
              ? 'border-blue-600 ring-2 ring-blue-600/15'
              : 'border-slate-200/90 dark:border-slate-800'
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
          {/* Editor Header Toolbar */}
          <div className="flex flex-col gap-2.5 border-b border-slate-200/70 bg-slate-50/50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/30 sm:flex-row sm:items-center sm:justify-between sm:px-5">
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
                className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap sm:flex-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Upload className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                Upload file
              </button>
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap sm:flex-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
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
                  className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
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
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Paste Terms of Service, Privacy Policy, or drop a .txt / .md file."
              aria-label="Terms and Conditions or Privacy Policy text"
              rows={3}
              maxLength={250_000}
              className="subtle-scroll w-full min-h-[84px] max-h-[380px] resize-y bg-transparent px-4 py-3.5 text-[14.5px] leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500 sm:px-5"
            />

            {isDragging && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-blue-50/80 backdrop-blur-[1px] dark:bg-blue-950/60">
                <Upload className="mb-2 h-7 w-7 text-blue-700 dark:text-blue-300" aria-hidden="true" />
                <p className="text-sm font-semibold text-blue-900 dark:text-blue-100">
                  Release to load document locally
                </p>
              </div>
            )}
          </div>

          {/* Editor Footer */}
          <div className="flex flex-col gap-3 border-t border-slate-200/70 bg-slate-50/50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/30 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono-num font-medium text-slate-700 dark:text-slate-200">
                {liveStats.wordCount.toLocaleString()} words
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{liveStats.estimatedReadMinutes} min read</span>
              {liveStats.timeSavedMinutes > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {liveStats.timeSavedMinutes} min saved
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-slate-400 dark:text-slate-500 sm:inline whitespace-nowrap">
                <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono-num text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  ⌘/Ctrl + Enter
                </kbd>
              </span>

              <button
                type="button"
                disabled={!isReady}
                onClick={() => onAnalyze()}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500 dark:focus-visible:ring-offset-[#0D1322] sm:w-auto"
              >
                Analyse Policy
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Clean Utility Sidebar */}
        <aside className="space-y-4">
          {/* Live Benchmark Star Rating Card */}
          <div className="rounded-xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-[#0D1322]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xs font-semibold text-slate-500 dark:text-slate-400">
                Benchmark rating
              </h2>
              {liveBenchmark && (
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono-num text-[11px] font-bold ${
                    GRADE_CHIP[liveBenchmark.grade] ?? GRADE_CHIP.C
                  }`}
                >
                  Grade {liveBenchmark.grade}
                </span>
              )}
            </div>

            {liveBenchmark ? (
              <div className="mt-3">
                <div className="flex items-baseline justify-between gap-2">
                  <StarRating rating={liveBenchmark.stars} size="md" />
                  <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                    {liveBenchmark.score}/100 risk
                  </span>
                </div>
                <p className="mt-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {liveBenchmark.verdict}
                </p>
                <div className="mt-3 grid grid-cols-3 divide-x divide-slate-100 rounded-lg border border-slate-100 bg-slate-50/70 py-2 text-center text-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/50">
                  <div>
                    <div className="font-mono-num font-semibold text-red-700 dark:text-red-400">
                      {liveBenchmark.red}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Red</div>
                  </div>
                  <div>
                    <div className="font-mono-num font-semibold text-amber-700 dark:text-amber-400">
                      {liveBenchmark.caution}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Caution</div>
                  </div>
                  <div>
                    <div className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                      {liveBenchmark.green}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Green</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-2.5">
                <StarRating rating={0} size="md" showValue={false} muted />
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Live 1–5 star score updates automatically as you paste text.
                </p>
              </div>
            )}
          </div>

          {/* Sample Policies List */}
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#0D1322]">
            <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <h2 className="font-display text-xs font-semibold text-slate-500 dark:text-slate-400">
                Sample policies
              </h2>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {SAMPLE_POLICIES.map((sample) => {
                const meta = sampleMeta[sample.id];
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleSelectSample(sample)}
                    className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:bg-slate-50 dark:hover:bg-slate-800/40 dark:focus-visible:bg-slate-800/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-display text-sm font-semibold text-slate-900 group-hover:text-blue-700 dark:text-slate-100 dark:group-hover:text-blue-400">
                          {sample.name}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <StarRating rating={meta?.stars ?? 3} size="sm" />
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                        <span
                          className={`rounded border px-1.5 py-px font-mono-num text-[10px] font-bold ${
                            GRADE_CHIP[sample.expectedGrade] ?? GRADE_CHIP.C
                          }`}
                        >
                          {sample.expectedGrade}
                        </span>
                      </div>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-700 dark:text-slate-600 dark:group-hover:text-blue-400"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Reference Frameworks */}
          <RegulatoryDirectory />
        </aside>
      </div>
    </div>
  );
};
