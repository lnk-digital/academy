import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  media?: ReactNode;
  children: ReactNode;
  padded?: boolean;
}

export function Card({
  media,
  children,
  padded = true,
  className = '',
  ...props
}: CardProps) {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-line-hairline bg-surface ${className}`}
      {...props}
    >
      {media ? <div className="w-full overflow-hidden border-b border-line-hairline">{media}</div> : null}
      <div className={padded ? 'p-5 sm:p-6' : ''}>{children}</div>
    </div>
  );
}
