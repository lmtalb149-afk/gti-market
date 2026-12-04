import React from 'react';
import { Star } from 'lucide-react';

interface StarRatingProps {
  rating: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onChange?: (val: number) => void;
}

const SIZE_CLASSES = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

export function StarRating({ rating, size = 'sm', interactive = false, onChange }: StarRatingProps) {
  const iconClass = SIZE_CLASSES[size];

  return (
    <div className="inline-flex items-center gap-0.5" dir="ltr">
      {[1, 2, 3, 4, 5].map((star) => {
        const isFull = star <= Math.floor(rating + 0.2);
        const isHalf = !isFull && star - 0.8 <= rating;
        if (interactive && onChange) {
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              aria-label={`${star} نجوم`}
              className="p-0.5 transition-transform hover:scale-110 active:scale-95 cursor-pointer"
            >
              <Star
                className={`${iconClass} ${
                  star <= rating
                    ? 'fill-amber-400 text-amber-400'
                    : 'fill-slate-100 text-slate-300 hover:text-amber-300'
                }`}
              />
            </button>
          );
        }
        if (isHalf) {
          return (
            <span key={star} className={`relative inline-block ${iconClass}`}>
              <Star className={`${iconClass} fill-slate-100 text-slate-300`} />
              <span className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
                <Star className={`${iconClass} fill-amber-400 text-amber-400`} />
              </span>
            </span>
          );
        }
        return (
          <Star
            key={star}
            className={`${iconClass} ${
              isFull ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300'
            }`}
          />
        );
      })}
    </div>
  );
}
