import type { HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  glass?: boolean;
  sparkle?: boolean;
}

export function Card({
  className = '',
  glass = false,
  sparkle = false,
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`${
        glass
          ? 'metric-glass-card group relative rounded-2xl p-5'
          : 'bg-card border border-subtle rounded-2xl shadow-sm p-5'
      } ${className}`}
      {...rest}
    >
      {glass && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
        >
          <div className="metric-glass-grain" />
          {sparkle && <div className="sparkle-card-sheen" />}
        </div>
      )}
      {children}
    </div>
  );
}

