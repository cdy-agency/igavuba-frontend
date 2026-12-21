'use client';

import { Check, CloudOff, Loader2, AlertTriangle } from 'lucide-react';
import {
  examDraftSaveStatusLabel,
  type ExamBuilderDraftSaveStatus,
} from '@/lib/exam-draft-save-status';
import { cn } from '@/lib/utils';

interface ExamDraftSaveStatusBadgeProps {
  status: ExamBuilderDraftSaveStatus;
  className?: string;
}

export function ExamDraftSaveStatusBadge({ status, className }: ExamDraftSaveStatusBadgeProps) {
  const label = examDraftSaveStatusLabel(status);
  const spinning = status === 'saving' || status === 'reconnecting';
  const positive = status === 'saved';
  const warning =
    status === 'failed' || status === 'conflict' || status === 'stuck' || status === 'offline';

  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
        positive && 'border-emerald-200/80 bg-emerald-50/90 text-emerald-800',
        warning && 'border-amber-200/80 bg-amber-50/90 text-amber-950',
        status === 'failed' && 'border-destructive/25 bg-destructive/5 text-destructive',
        status === 'conflict' && 'border-destructive/25 bg-destructive/5 text-destructive',
        !positive && !warning && 'border-border/70 bg-muted/40 text-muted-foreground',
        className,
      )}
    >
      {spinning ? (
        <Loader2 className="h-3 w-3 shrink-0 animate-spin opacity-80" aria-hidden />
      ) : positive ? (
        <Check className="h-3 w-3 shrink-0 opacity-80" aria-hidden />
      ) : status === 'offline' ? (
        <CloudOff className="h-3 w-3 shrink-0 opacity-80" aria-hidden />
      ) : warning ? (
        <AlertTriangle className="h-3 w-3 shrink-0 opacity-80" aria-hidden />
      ) : null}
      <span>{label}</span>
    </span>
  );
}