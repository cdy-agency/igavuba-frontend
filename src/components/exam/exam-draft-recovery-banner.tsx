'use client';

import { useState } from 'react';
import { AlertTriangle, CloudOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ExamBuilderDraftSaveStatus } from '@/hooks/use-exam-builder-draft';
import { STUCK_SYNC_USER_MESSAGE } from '@/lib/exam-draft-replay-errors';
import { cn } from '@/lib/utils';

const ALERT_STATUS: ExamBuilderDraftSaveStatus[] = [
  'failed',
  'conflict',
  'offline',
  'reconnecting',
  'saving',
  'stuck',
];

interface ExamDraftRecoveryBannerProps {
  recoveryAvailable: boolean;
  saveStatus: ExamBuilderDraftSaveStatus;
  saveStatusMessage?: string | null;
  pendingOperationCount?: number;
  onRestore: () => void | Promise<void>;
  onDismiss: () => void | Promise<void>;
  onRetrySync?: () => void | Promise<void>;
}

export function ExamDraftRecoveryBanner({
  recoveryAvailable,
  saveStatus,
  saveStatusMessage,
  pendingOperationCount = 0,
  onRestore,
  onDismiss,
  onRetrySync,
}: ExamDraftRecoveryBannerProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (!recoveryAvailable && !ALERT_STATUS.includes(saveStatus)) {
    return null;
  }

  const isRecovery = recoveryAvailable;
  const tone = isRecovery
    ? 'border-amber-200/80 bg-amber-50/90 text-amber-950'
    : saveStatus === 'failed' || saveStatus === 'conflict'
      ? 'border-destructive/20 bg-destructive/5 text-destructive'
      : saveStatus === 'stuck'
        ? 'border-amber-200/80 bg-amber-50/90 text-amber-950'
        : 'border-border bg-muted/30 text-muted-foreground';

  const statusLine =
    saveStatus === 'saving'
      ? 'Syncing changes…'
      : saveStatus === 'reconnecting'
        ? 'Reconnecting…'
        : saveStatus === 'offline'
          ? 'Offline — saved on this device'
          : saveStatus === 'failed'
            ? (saveStatusMessage ?? 'Some changes could not sync')
            : saveStatus === 'conflict'
              ? (saveStatusMessage ?? 'Local changes conflict with the server')
              : saveStatus === 'stuck'
                ? STUCK_SYNC_USER_MESSAGE
                : null;

  return (
    <div
      className={cn(
        'mb-2 border-b px-1 py-1.5 text-xs',
        tone,
      )}
      role="status"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="flex min-w-0 flex-1 items-center gap-1.5">
          {isRecovery ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
          ) : saveStatus === 'offline' ? (
            <CloudOff className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
          ) : saveStatus === 'failed' || saveStatus === 'conflict' || saveStatus === 'stuck' ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
          ) : (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin opacity-80" aria-hidden />
          )}
          <span className="truncate">
            {isRecovery ? 'Unsaved work found on this device.' : statusLine}
          </span>
        </p>
        {isRecovery ? (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-foreground/80 hover:text-foreground"
              onClick={() => void onDismiss()}
            >
              Keep server copy
            </Button>
            <Button type="button" size="sm" className="h-7 px-2.5 text-xs" onClick={() => void onRestore()}>
              Restore
            </Button>
          </div>
        ) : saveStatus === 'stuck' || saveStatus === 'failed' || saveStatus === 'reconnecting' ? (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setDetailsOpen((open) => !open)}
            >
              {detailsOpen ? 'Hide details' : 'Details'}
            </Button>
            {onRetrySync ? (
              <Button
                type="button"
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => void onRetrySync()}
              >
                Retry sync
              </Button>
            ) : null}
          </div>
        ) : saveStatus === 'conflict' ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => void onDismiss()}
          >
            Use server copy
          </Button>
        ) : null}
      </div>
      {detailsOpen && pendingOperationCount > 0 ? (
        <p className="mt-1.5 pl-5 text-[11px] leading-snug text-muted-foreground">
          {pendingOperationCount} change{pendingOperationCount === 1 ? '' : 's'} still waiting to
          sync. Nothing has been deleted from this device.
        </p>
      ) : null}
    </div>
  );
}