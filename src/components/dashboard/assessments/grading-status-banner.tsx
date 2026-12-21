'use client';

import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export function GradingStatusBanner({
  children,
  tone = 'attention',
  className,
}: {
  children: ReactNode;
  tone?: 'attention' | 'neutral';
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm',
        tone === 'attention' && 'border-amber-200/80 bg-amber-50/80 text-amber-950',
        tone === 'neutral' && 'border-border bg-muted/30 text-foreground',
        className,
      )}
      role="status"
    >
      <AlertCircle
        className={cn(
          'mt-0.5 h-4 w-4 shrink-0',
          tone === 'attention' ? 'text-amber-700' : 'text-muted-foreground',
        )}
      />
      <p className="font-medium leading-snug">{children}</p>
    </div>
  );
}