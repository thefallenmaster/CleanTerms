import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  HelpCircle,
  Moon,
  Sun,
} from 'lucide-react';
import { BrandMark } from './components/BrandMark';
import { FindingsList } from './components/FindingsList';
import { HighlightedDocument } from './components/HighlightedDocument';
import { HistoryDrawer } from './components/HistoryDrawer';
import { HowItWorksModal } from './components/HowItWorksModal';
import { InputPanel } from './components/InputPanel';
import { ScoreOverview } from './components/ScoreOverview';
import {
  analyzeDocument,
  generateMarkdownReport,
  generatePlainTextReport,
} from './engine/analyser';
import {
  AnalysisReport,
  CategoryId,
  DocumentSentence,
  Finding,
  HistoryEntry,
  Severity,
} from './engine/types';

type Theme = 'light' | 'dark';
type MobileTab = 'summary' | 'findings' | 'document';

interface ToastState {
  message: string;
  tone: 'neutral' | 'success' | 'error';
}

const HISTORY_KEY = 'clearterms.history.v1';
const THEME_KEY = 'clearterms.theme.v1';
const MAX_HISTORY = 15;

function loadInitialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

function isValidHistoryEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.title === 'string' &&
    typeof e.analyzedAt === 'string' &&
    typeof e.riskScore === 'number' &&
    typeof e.grade === 'string' &&
    typeof e.verdictLabel === 'string' &&
    typeof e.wordCount === 'number' &&
    typeof e.redFlagCount === 'number' &&
    typeof e.cautionCount === 'number' &&
    typeof e.greenFlagCount === 'number' &&
    typeof e.rawText === 'string'
  );
}

function loadHistory(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidHistoryEntry) : [];
  } catch {
    return [];
  }
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugifyTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'clearterms-report';
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(loadInitialTheme);
  const [inputText, setInputText] = useState('');
  const [inputTitle, setInputTitle] = useState('');
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);

  // Filters & active highlight state
  const [activeSeverity, setActiveSeverity] = useState<Severity | 'all'>('all');
  const [activeCategory, setActiveCategory] = useState<CategoryId | 'all'>('all');
  const [selectedSentenceId, setSelectedSentenceId] = useState<string | null>(null);
  const [highlightToken, setHighlightToken] = useState(0);
  const [mobileTab, setMobileTab] = useState<MobileTab>('summary');

  // Overlays & feedback
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Sync Tailwind v4 `.dark` class with `<html>`
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const notify = useCallback((message: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
    setToast({ message, tone });
  }, []);

  const persistHistory = useCallback((next: HistoryEntry[]) => {
    setHistory(next);
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // If quota exceeded, trim stored history gracefully
      try {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next.slice(0, 5)));
      } catch {
        // Ignore
      }
    }
  }, []);

  const handleAnalyze = useCallback(
    (overrideText?: string, overrideTitle?: string) => {
      const textToScan = overrideText ?? inputText;
      const titleToUse = overrideTitle ?? inputTitle;
      if (textToScan.trim().length < 20) {
        notify('Paste at least a sentence or two to analyse.', 'error');
        return;
      }

      const nextReport = analyzeDocument(textToScan, titleToUse);
      setReport(nextReport);
      setActiveSeverity('all');
      setActiveCategory('all');
      setSelectedSentenceId(null);
      setMobileTab('summary');

      // Save compact summary + raw text (capped to keep localStorage fast & safe)
      const entry: HistoryEntry = {
        id: nextReport.id,
        title: nextReport.title,
        analyzedAt: nextReport.analyzedAt,
        riskScore: nextReport.riskScore,
        grade: nextReport.grade,
        verdictLabel: nextReport.verdictLabel,
        wordCount: nextReport.stats.wordCount,
        redFlagCount: nextReport.stats.redFlagCount,
        cautionCount: nextReport.stats.cautionCount,
        greenFlagCount: nextReport.stats.greenFlagCount,
        rawText: textToScan.slice(0, 80_000),
      };

      const deduped = history.filter(
        (h) => !(h.title === entry.title && h.wordCount === entry.wordCount && h.riskScore === entry.riskScore)
      );
      persistHistory([entry, ...deduped].slice(0, MAX_HISTORY));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [inputText, inputTitle, history, notify, persistHistory]
  );

  // Global Ctrl/Cmd + Enter shortcut while on input screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !report && inputText.trim().length >= 20) {
        e.preventDefault();
        handleAnalyze();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [report, inputText, handleAnalyze]);

  const handleJumpToFinding = (finding: Finding) => {
    setSelectedSentenceId(finding.sentenceId);
    setHighlightToken((n) => n + 1);
    setMobileTab('document');
  };

  const handleSelectDocumentSentence = (sentence: DocumentSentence) => {
    setSelectedSentenceId(sentence.id);
  };

  const handleCopyReport = async () => {
    if (!report) return;
    const md = generateMarkdownReport(report);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      notify('Copied Markdown TL;DR report to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('Could not access clipboard. Use Download .md instead.', 'error');
    }
  };

  const handleDownloadMarkdown = () => {
    if (!report) return;
    triggerDownload(
      generateMarkdownReport(report),
      `${slugifyTitle(report.title)}.md`,
      'text/markdown;charset=utf-8'
    );
    notify('Downloaded Markdown report.', 'success');
  };

  const handleDownloadText = () => {
    if (!report) return;
    triggerDownload(
      generatePlainTextReport(report),
      `${slugifyTitle(report.title)}.txt`,
      'text/plain;charset=utf-8'
    );
    notify('Downloaded plain-text report.', 'success');
  };

  const handleLoadHistoryEntry = (entry: HistoryEntry) => {
    if (typeof entry.rawText !== 'string' || !entry.rawText.trim()) {
      notify('This saved scan could not be reopened because its text is missing.', 'error');
      return;
    }
    setInputTitle(entry.title);
    setInputText(entry.rawText);
    const nextReport = analyzeDocument(entry.rawText, entry.title);
    setReport(nextReport);
    setActiveSeverity('all');
    setActiveCategory('all');
    setSelectedSentenceId(null);
    setMobileTab('summary');
    setIsHistoryOpen(false);
    notify(`Reopened "${entry.title}".`, 'neutral');
  };

  const handleDeleteHistoryEntry = (id: string) => {
    persistHistory(history.filter((h) => h.id !== id));
  };

  const handleClearHistory = () => {
    persistHistory([]);
    notify('Cleared local scan history.', 'neutral');
  };

  const handleNewScan = () => {
    setReport(null);
    setSelectedSentenceId(null);
    setActiveSeverity('all');
    setActiveCategory('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F5F7] text-slate-900 transition-colors duration-150 dark:bg-[#141416] dark:text-slate-100">
      {/* Crisp Single-Row Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white dark:border-[#2A2A2F] dark:bg-[#1C1C1F]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={handleNewScan}
            className="inline-flex items-center gap-2.5 font-display text-[17px] font-bold tracking-tight text-slate-900 transition-opacity hover:opacity-80 whitespace-nowrap shrink-0 dark:text-white"
          >
            <BrandMark size="sm" />
            <span>ClearTerms</span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Actions */}
          <nav className="flex items-center gap-1 sm:gap-6" aria-label="Primary navigation">
            <a
              href="#scanner"
              onClick={() => {
                if (report) handleNewScan();
              }}
              className="hidden rounded-lg px-2 py-1 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:text-white md:inline"
            >
              Scanner
            </a>
            <a
              href="#sample-policies"
              onClick={() => {
                if (report) handleNewScan();
              }}
              className="hidden rounded-lg px-2 py-1 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:text-white md:inline"
            >
              Policies
            </a>
            <button
              type="button"
              onClick={() => setIsHowItWorksOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:text-white sm:text-sm"
            >
              <HelpCircle className="h-4 w-4 sm:hidden" aria-hidden="true" />
              <span className="hidden sm:inline">How It Works</span>
            </button>

            <button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:text-white sm:text-sm"
            >
              <Clock className="h-4 w-4 sm:hidden" aria-hidden="true" />
              <span className="hidden sm:inline">History</span>
              {history.length > 0 && (
                <span className="font-mono-num text-xs text-slate-400 dark:text-slate-500">
                  ({history.length})
                </span>
              )}
            </button>
          </nav>

          {/* Zone 3: Theme Toggle & Contextual Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] dark:border-[#32323A] dark:bg-[#242429] dark:text-slate-300 dark:hover:bg-[#2E2E35] dark:hover:text-white"
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {report && (
              <button
                type="button"
                onClick={handleNewScan}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#3B82F6] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">New Scan</span>
                <span className="sm:hidden">New</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {!report ? (
          <InputPanel
            text={inputText}
            title={inputTitle}
            onTextChange={setInputText}
            onTitleChange={setInputTitle}
            onAnalyze={handleAnalyze}
            onOpenHowItWorks={() => setIsHowItWorksOpen(true)}
            onNotify={notify}
          />
        ) : (
          <div className="mx-auto max-w-[1440px] px-4 pb-6 pt-4 sm:px-6 lg:pt-5 animate-panel-enter">
            {/* Mobile Tab Switcher */}
            <div className="mb-4 flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 lg:hidden dark:border-[#2E2E35] dark:bg-[#202024]">
              {(
                [
                  { id: 'summary', label: 'Summary' },
                  { id: 'findings', label: `Findings (${report.stats.totalFindings})` },
                  { id: 'document', label: 'Document' },
                ] as const
              ).map((tab) => {
                const isActive = mobileTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMobileTab(tab.id)}
                    className={`flex-1 rounded-md px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-blue-700 text-white dark:bg-blue-600'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Responsive Split-Pane Workspace on Desktop */}
            <div className="grid grid-cols-1 gap-5 lg:h-[calc(100vh-5.75rem)] lg:grid-cols-[minmax(400px,490px)_1fr]">
              {/* Left Pane: Score Summary + Filterable Findings */}
              <div
                className={`subtle-scroll space-y-6 lg:overflow-y-auto lg:pr-2 ${
                  mobileTab === 'document' ? 'hidden lg:block' : 'block'
                }`}
              >
                <div className={mobileTab === 'findings' ? 'hidden lg:block' : 'block'}>
                  <ScoreOverview
                    report={report}
                    copied={copied}
                    activeCategory={activeCategory}
                    onCopyReport={handleCopyReport}
                    onDownloadMarkdown={handleDownloadMarkdown}
                    onDownloadText={handleDownloadText}
                    onJumpToFinding={handleJumpToFinding}
                    onSelectCategory={(cat) => {
                      setActiveCategory(cat);
                      if (cat !== 'all') setMobileTab('findings');
                    }}
                  />
                </div>

                <div className={mobileTab === 'summary' ? 'hidden lg:block' : 'block'}>
                  <FindingsList
                    findings={report.findings}
                    activeSeverity={activeSeverity}
                    activeCategory={activeCategory}
                    selectedSentenceId={selectedSentenceId}
                    onSeverityChange={setActiveSeverity}
                    onCategoryChange={setActiveCategory}
                    onSelectFinding={handleJumpToFinding}
                  />
                </div>
              </div>

              {/* Right Pane: Interactive Highlighted Document */}
              <div
                className={`min-h-[65vh] lg:h-full lg:min-h-0 ${
                  mobileTab === 'document' ? 'block' : 'hidden lg:block'
                }`}
              >
                <HighlightedDocument
                  report={report}
                  highlightedSentenceId={selectedSentenceId}
                  highlightToken={highlightToken}
                  onSelectSentence={handleSelectDocumentSentence}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Clean Charcoal Footer (mirrors reference screenshot) */}
      {!report && (
        <footer className="border-t border-slate-200 bg-white py-10 dark:border-[#2A2A2F] dark:bg-[#1C1C1F]">
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 px-4 sm:grid-cols-[1.5fr_1fr] sm:px-6">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                About ClearTerms
              </h3>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                ClearTerms is an open-source, 100% client-side policy scanner built to help everyday people spot hidden privacy, billing, and legal-rights risks before agreeing. Nothing you paste is ever uploaded. Informational only — not legal advice.
              </p>
            </div>
            <div className="flex flex-col gap-2 text-xs text-slate-600 dark:text-slate-400 sm:items-start">
              <a href="#scanner" className="hover:text-slate-900 dark:hover:text-white">
                Policy Scanner
              </a>
              <a href="#sample-policies" className="hover:text-slate-900 dark:hover:text-white">
                Sample Policies
              </a>
              <button
                type="button"
                onClick={() => setIsHowItWorksOpen(true)}
                className="text-left hover:text-slate-900 dark:hover:text-white"
              >
                How It Works &amp; Rules
              </button>
              <button
                type="button"
                onClick={() => setIsHistoryOpen(true)}
                className="text-left hover:text-slate-900 dark:hover:text-white"
              >
                Local Scan History
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Drawers & Modals */}
      <HistoryDrawer
        isOpen={isHistoryOpen}
        entries={history}
        onClose={() => setIsHistoryOpen(false)}
        onSelectEntry={handleLoadHistoryEntry}
        onDeleteEntry={handleDeleteHistoryEntry}
        onClearAll={handleClearHistory}
      />

      <HowItWorksModal
        isOpen={isHowItWorksOpen}
        onClose={() => setIsHowItWorksOpen(false)}
      />

      {/* Non-intrusive Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-panel-enter fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900 whitespace-nowrap"
        >
          <span
            className={
              toast.tone === 'error'
                ? 'text-red-300 dark:text-red-600'
                : toast.tone === 'success'
                ? 'text-emerald-300 dark:text-emerald-700'
                : ''
            }
          >
            {toast.message}
          </span>
        </div>
      )}
    </div>
  );
}
