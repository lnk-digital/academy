import { forwardRef, useId, type TextareaHTMLAttributes } from 'react';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, id, rows = 4, className = '', ...props }, ref) => {
    const generatedId = useId();
    const textareaId = id ?? generatedId;

    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-sm font-medium text-ink-primary"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          aria-invalid={error ? 'true' : undefined}
          className={`w-full rounded-lg bg-surface p-3.5 text-sm text-ink-primary placeholder:text-ink-muted border transition-colors focus:outline-none focus:ring-2 focus:ring-accent/25 ${
            error
              ? 'border-[var(--status-danger)] focus:border-[var(--status-danger)]'
              : 'border-line-hairline hover:border-line-strong focus:border-accent'
          } disabled:opacity-60 disabled:bg-subtle ${className}`}
          {...props}
        />
        {error ? (
          <p className="text-xs text-[var(--status-danger)]">{error}</p>
        ) : hint ? (
          <p className="text-xs text-ink-muted">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
