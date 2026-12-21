'use client';

import { CloudOff, CloudUpload, Loader2 } from 'lucide-react';
import type { AttemptSaveStatus } from '@/hooks/use-attempt-autosave';
import { cn } from '@/lib/utils';

export function AttemptSaveStatus({
  status,
  lastSavedAt,
  className,
}: {
  status: AttemptSaveStatus;
  lastSavedAt: string | null;
  className?: string;
}) {
  if (status === 'idle') return null;

  let label = 'Saving…';
  let icon = <Loader2 className="h-3.5 w-3.5 animate-spin" />;

  if (status === 'saved') {
    label = lastSavedAt
      ? `Saved ${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      : 'Saved';
    icon = <CloudUpload className="h-3.5 w-3.5" />;
  } else if (status === 'offline') {
    label = 'Offline — saved on this device';
    icon = <CloudOff className="h-3.5 w-3.5" />;
  } else if (status === 'pending' || status === 'error') {
    label = 'Sync pending…';
    icon = <CloudUpload className="h-3.5 w-3.5" />;
  }

  return (
    <div
      className={cn(
        'flex items-center gap-1.5 text-xs text-muted-foreground',
        status === 'offline' && 'text-amber-700 dark:text-amber-400',
        className,
      )}
      aria-live="polite"
    >
      {icon}
      <span>{label}</span>
    </div>
  );
}