'use client';

import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft } from 'lucide-react';

export function AssessmentFooter({
  target,
  onPrevious,
  children,
  message,
}: {
  target?: HTMLElement | null;
  onPrevious?: () => void;
  children: ReactNode;
  message?: ReactNode;
}) {
  const content = (
    <div className="mx-auto max-w-4xl px-4 py-3 sm:px-6">
      {message ? <div role="alert" className="mb-2 text-sm text-destructive">{message}</div> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onPrevious} disabled={!onPrevious} className="inline-flex h-10 items-center gap-2 rounded px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-40">
          <ChevronLeft className="h-4 w-4" />Previous
        </button>
        <div className="flex flex-wrap items-center justify-end gap-3">{children}</div>
      </div>
    </div>
  );
  if (target === null) return null;
  return target ? createPortal(content, target) : content;
}
