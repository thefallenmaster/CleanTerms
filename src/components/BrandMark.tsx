import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'lg';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 'sm' }) => {
  if (size === 'lg') {
    return (
      <svg
        width="56"
        height="48"
        viewBox="0 0 56 48"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="52" height="8" rx="4" fill="#22C55E" />
        <rect x="2" y="14" width="44" height="8" rx="4" fill="#F59E0B" />
        <rect x="2" y="26" width="50" height="8" rx="4" fill="#F97316" />
        <rect x="2" y="38" width="38" height="8" rx="4" fill="#EF4444" />
      </svg>
    );
  }

  return (
    <svg
      width="24"
      height="20"
      viewBox="0 0 24 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="1" y="1" width="22" height="3.2" rx="1.6" fill="#22C55E" />
      <rect x="1" y="6" width="18" height="3.2" rx="1.6" fill="#F59E0B" />
      <rect x="1" y="11" width="21" height="3.2" rx="1.6" fill="#F97316" />
      <rect x="1" y="16" width="15" height="3.2" rx="1.6" fill="#EF4444" />
    </svg>
  );
};
