import React from 'react';
import { REGULATORY_FRAMEWORKS } from '../data/regulatoryFrameworks';

export const RegulatoryDirectory: React.FC = () => {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#0D1322]">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <h2 className="font-display text-xs font-semibold text-slate-500 dark:text-slate-400">
          Referenced laws
        </h2>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          Non-affiliated
        </span>
      </div>

      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {REGULATORY_FRAMEWORKS.map((item) => (
          <li key={item.id} className="flex items-baseline justify-between gap-3 px-4 py-2.5 text-xs">
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                {item.statute}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {item.jurisdiction}
              </p>
            </div>
            <span className="font-mono-num shrink-0 text-[11px] font-medium text-blue-700 dark:text-blue-400">
              {item.acronym.split(' · ')[0]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
