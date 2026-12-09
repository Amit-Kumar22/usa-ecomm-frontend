'use client';

import React from 'react';
import { Star } from 'lucide-react';

interface ReviewStarsProps {
  rating: number;
  interactive?: boolean;
  onChange?: (rating: number) => void;
  label?: string;
}

export default function ReviewStars({
  rating,
  interactive = false,
  onChange,
  label,
}: ReviewStarsProps) {
  return (
    <div
      className={`review-stars${interactive ? ' is-interactive' : ''}`}
      role={interactive ? 'radiogroup' : 'img'}
      aria-label={label || `${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((value) => (
        interactive ? (
          <button
            key={value}
            className={`review-star-button${value <= rating ? ' is-selected' : ''}`}
            type="button"
            role="radio"
            aria-checked={rating === value}
            aria-label={`${value} star${value === 1 ? '' : 's'}`}
            onClick={() => onChange?.(value)}
          >
            <Star size={18} fill={value <= rating ? 'currentColor' : 'none'} />
          </button>
        ) : (
          <Star
            key={value}
            className={value <= rating ? 'is-selected' : ''}
            size={14}
            fill={value <= rating ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        )
      ))}
    </div>
  );
}
