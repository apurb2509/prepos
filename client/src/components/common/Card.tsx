import type { HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  glass?: boolean;
}

export function Card({ className = '', glass = false, children, ...rest }: CardProps) {
  return (
    <div
      className={`${
        glass
          ? 'metric-glass-card relative overflow-hidden rounded-2xl p-5'
          : 'bg-card border border-subtle rounded-2xl shadow-sm p-5'
      } ${className}`}
      {...rest}
    >
      {glass && <div aria-hidden="true" className="metric-glass-grain" />}
      {children}
    </div>
  );
}

