import React from 'react';
import { Star } from 'lucide-react';

interface StarRatingProps {
  rating: number;
  size?: 'sm' | 'md';
  showValue?: boolean;
  muted?: boolean;
}

export const StarRating: React.FC<StarRatingProps> = ({
  rating,
  size = 'sm',
  showValue = true,
  muted = false,
}) => {
  const safeRating = Math.max(0, Math.min(5, rating));
  const iconClass = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';

  return (
    <div
      className="inline-flex items-center gap-1"
      aria-label={muted ? 'Fairness rating pending input' : `Fairness benchmark ${safeRating.toFixed(1)} out of 5 stars`}
    >
      <div className="inline-flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((starIndex) => {
          const fillRatio = Math.max(0, Math.min(1, safeRating - (starIndex - 1)));
          const isFull = fillRatio >= 0.75;
          const isHalf = !isFull && fillRatio >= 0.25;

          if (muted) {
            return (
              <Star
                key={starIndex}
                className={`${iconClass} text-blue-200 dark:text-slate-700`}
              />
            );
          }

          if (isFull) {
            return (
              <Star
                key={starIndex}
                className={`${iconClass} fill-amber-400 text-amber-400`}
              />
            );
          }

          if (isHalf) {
            return (
              <span key={starIndex} className={`relative inline-flex ${iconClass}`}>
                <Star className={`${iconClass} text-slate-300 dark:text-slate-600`} />
                <span className="absolute inset-0 overflow-hidden" style={{ width: '50%' }}>
                  <Star className={`${iconClass} fill-amber-400 text-amber-400`} />
                </span>
              </span>
            );
          }

          return (
            <Star
              key={starIndex}
              className={`${iconClass} text-slate-300 dark:text-slate-600`}
            />
          );
        })}
      </div>

      {showValue && !muted && (
        <span className="font-mono-num text-xs font-semibold text-slate-700 dark:text-slate-200">
          {safeRating.toFixed(1)}
        </span>
      )}
    </div>
  );
};
