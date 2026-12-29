import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 border border-dashed border-subtle rounded-2xl">
      <div className="p-3 rounded-2xl bg-primary/10 text-primary mb-3">{icon}</div>
      <h3 className="text-sm font-semibold text-main">{title}</h3>
      <p className="text-xs text-muted max-w-sm mt-1">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

