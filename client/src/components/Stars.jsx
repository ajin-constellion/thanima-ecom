import { Star } from 'lucide-react';

export default function Stars({ rating = 0, size = 14, className = '' }) {
  const value = Math.max(0, Math.min(5, Number(rating) || 0));
  const rounded = Math.round(value);
  return (
    <span
      className={`stars ${className}`.trim()}
      role="img"
      aria-label={`Rated ${value.toFixed(1)} out of 5`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          strokeWidth={1.6}
          fill={i <= rounded ? 'currentColor' : 'none'}
          color={i <= rounded ? 'currentColor' : '#c9b89f'}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}
