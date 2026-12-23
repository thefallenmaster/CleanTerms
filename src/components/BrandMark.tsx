import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'lg';
}

/**
 * Custom ClearTerms mark: a chamfered legal page with one buried clause
 * flagged in coral beneath an intersecting precision inspection loupe.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 'sm' }) => {
  const isLarge = size === 'lg';
  const dim = isLarge ? 52 : 24;

  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-slate-900 dark:text-white"
    >
      {/* Chamfered document sheet (open silhouette, no boxed badge) */}
      <path
        d="M9 9.5C9 7.015 11.015 5 13.5 5H27.2L37 14.8V36.5C37 38.985 34.985 41 32.5 41H13.5C11.015 41 9 38.985 9 36.5V9.5Z"
        className="fill-white dark:fill-[#1C1C1F]"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Crisp dog-ear fold */}
      <path
        d="M26.5 5V12.5C26.5 14.157 27.843 15.5 29.5 15.5H37"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Routine text lines */}
      <rect x="14.5" y="13.5" width="7.5" height="3.2" rx="1.6" fill="currentColor" opacity="0.3" />
      <rect x="14.5" y="29.6" width="7.5" height="3.2" rx="1.6" fill="currentColor" opacity="0.3" />

      {/* Flagged fine-print clause bar */}
      <rect x="14.5" y="20.6" width="16.5" height="4.4" rx="2.2" fill="#EF4444" />

      {/* Intersecting precision loupe */}
      <circle
        cx="32"
        cy="31.5"
        r="7.2"
        className="fill-white dark:fill-[#1C1C1F]"
        stroke="#2563EB"
        strokeWidth="3.2"
      />
      <path
        d="M37.4 36.9L43 42.5"
        stroke="#2563EB"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
    </svg>
  );
};
