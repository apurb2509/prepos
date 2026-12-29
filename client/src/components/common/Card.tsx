import type { HTMLAttributes } from 'react';

export function Card({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`bg-card border border-subtle rounded-2xl shadow-sm p-5 ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

