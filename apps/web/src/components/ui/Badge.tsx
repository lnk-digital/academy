import type { HTMLAttributes, ReactNode } from 'react';

export type BadgeVariant = 'active' | 'pending' | 'rejected' | 'free' | 'neutral';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  children: ReactNode;
}

const variantClasses: Record<BadgeVariant, string> = {
  active: 'bg-accent-soft text-accent border-accent/20',
  pending: 'bg-subtle text-[var(--status-warning)] border-line-hairline',
  rejected: 'bg-subtle text-[var(--status-danger)] border-line-hairline',
  free: 'bg-subtle text-ink-primary border-line-hairline',
  neutral: 'bg-subtle text-ink-secondary border-line-hairline',
};

export function Badge({
  variant = 'neutral',
  children,
  className = '',
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
