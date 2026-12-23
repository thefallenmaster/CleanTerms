import React, { useEffect } from 'react';
import { Lock, Scale, X } from 'lucide-react';
import { CATEGORY_META } from '../engine/rules';

interface HowItWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HowItWorksModal: React.FC<HowItWorksModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
    >
      <div
        className="animate-backdrop-fade fixed inset-0 bg-slate-950/40 backdrop-blur-[2px] dark:bg-black/60"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="animate-modal-pop relative z-10 flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#0F1521]">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <h2 id="how-it-works-title" className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            How ClearTerms works
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="subtle-scroll flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {/* Privacy Promise */}
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-4 dark:border-emerald-800/60 dark:bg-emerald-950/30">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            <div className="text-xs leading-relaxed text-emerald-900 dark:text-emerald-200">
              <strong className="font-semibold">100% deterministic &amp; local.</strong> There is no black-box AI, no backend server, and no API key. Every sentence is scanned directly inside your browser using transparent TypeScript pattern rules with negation guards (so “we do not sell your data” counts as a green flag, never a red flag).
            </div>
          </div>

          {/* Scoring Scale */}
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
              Scoring formula &amp; grades
            </h3>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Every scan starts from a neutral baseline of <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">14</span>. Risk clauses add points with diminishing returns for repeated wording (100% first hit, 45% second, 15% after). Green flags subtract points. Final scores are clamped between <span className="font-mono-num">4</span> and <span className="font-mono-num">98</span>.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5 dark:border-emerald-800/60 dark:bg-emerald-950/30">
                <p className="font-mono-num font-bold text-emerald-800 dark:text-emerald-300">0–29 · A / B</p>
                <p className="mt-0.5 text-emerald-700 dark:text-emerald-400">Looks Fair</p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 dark:border-amber-800/60 dark:bg-amber-950/30">
                <p className="font-mono-num font-bold text-amber-800 dark:text-amber-300">30–59 · C / D</p>
                <p className="mt-0.5 text-amber-700 dark:text-amber-400">Read Carefully</p>
              </div>
              <div className="rounded-lg border border-red-200 bg-red-50/60 p-2.5 dark:border-red-800/60 dark:bg-red-950/30">
                <p className="font-mono-num font-bold text-red-800 dark:text-red-300">60–100 · F</p>
                <p className="mt-0.5 text-red-700 dark:text-red-400">High Risk</p>
              </div>
            </div>
          </div>

          {/* All 8 Categories */}
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
              Detection categories &amp; weights
            </h3>
            <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {CATEGORY_META.map((cat) => (
                <li key={cat.id} className="p-3.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {cat.name}
                    </span>
                    <span
                      className={`font-mono-num text-[11px] font-medium ${
                        cat.isPositive
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {cat.weightLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{cat.description}</p>
                  {cat.regulatoryRefs.length > 0 && (
                    <p className="mt-1 text-[11px] font-medium text-blue-700 dark:text-blue-400">
                      Reference frameworks: {cat.regulatoryRefs.join(' · ')}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                    Examples: {cat.examplePhrases.map((p) => `“${p}”`).join(', ')}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          {/* Readability & Disclaimer */}
          <div className="flex items-start gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <Scale className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong className="font-semibold text-slate-700 dark:text-slate-300">Not legal advice.</strong> ClearTerms uses Flesch-Kincaid readability scoring and transparent phrase matching to help everyday people spot common patterns faster. Always consult a qualified lawyer for formal legal interpretation.
            </p>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 px-6 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
