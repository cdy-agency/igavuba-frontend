'use client';

import type { ReactNode } from 'react';

export const TOOLBAR_WRAP_CLASS =
  'flex flex-wrap items-center gap-x-0.5 gap-y-1 w-full overflow-x-auto py-1.5 px-2 content-start scrollbar-thin';

export function ToolbarWrap({ children }: { children: ReactNode }) {
  return <div className={TOOLBAR_WRAP_CLASS}>{children}</div>;
}

export function ToolbarGroup({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`inline-flex shrink-0 items-center gap-0.5 ${className}`.trim()}>{children}</div>
  );
}

export function ToolbarDivider() {
  return (
    <span
      className="mx-1 inline-block h-5 w-px shrink-0 self-center bg-border/80 dark:bg-border/60"
      aria-hidden
    />
  );
}

export interface ToolbarIconButtonProps {
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  children: ReactNode;
  className?: string;
}

export function ToolbarIconButton({
  onClick,
  active,
  disabled,
  title,
  children,
  className = '',
}: ToolbarIconButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onMouseDown={(event) => {
        event.preventDefault();
        onClick?.();
      }}
      className={[
        'inline-flex h-7 min-w-7 shrink-0 select-none items-center justify-center rounded px-1 text-sm transition-colors duration-100',
        'hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        'disabled:cursor-not-allowed disabled:opacity-40',
        active
          ? 'bg-primary/10 text-primary dark:bg-primary/20'
          : 'text-foreground',
        className,
      ].join(' ')}
    >
      {children}
    </button>
  );
}