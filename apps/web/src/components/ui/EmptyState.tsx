import type { ReactNode } from 'react';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-line-hairline bg-surface px-6 py-12 text-center">
      {icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-ink-muted">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-ink-primary">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-ink-secondary leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
