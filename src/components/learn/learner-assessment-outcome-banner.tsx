'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { buildLearnContentPath } from '@/lib/learn-navigation';
import { cn } from '@/lib/utils';

export type LearnerAssessmentKind = 'assignment' | 'quiz' | 'exam';

export type LearnerAssessmentOutcome =
  | 'passed'
  | 'completed'
  | 'under-review'
  | 'failed-retry'
  | 'failed-exhausted';

const KIND_LABEL: Record<LearnerAssessmentKind, string> = {
  assignment: 'assignment',
  quiz: 'quiz',
  exam: 'exam',
};

export function LearnerAssessmentOutcomeBanner({
  kind,
  outcome,
  courseSlug,
  contentId,
  attemptsRemaining,
  onRetry,
  className,
}: {
  kind: LearnerAssessmentKind;
  outcome: LearnerAssessmentOutcome;
  courseSlug?: string;
  contentId?: string;
  attemptsRemaining?: number;
  /** When already on the learn page, retry in-place instead of navigating. */
  onRetry?: () => void;
  className?: string;
}) {
  const label = KIND_LABEL[kind];
  const learnHref =
    courseSlug && contentId ? buildLearnContentPath(courseSlug, contentId) : null;

  if (outcome === 'passed' || outcome === 'completed') {
    return (
      <OutcomeBannerShell
        className={cn(
          'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-100',
          className,
        )}
        icon={<CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />}
        title={outcome === 'completed' ? `${capitalize(label)} completed` : `You passed this ${label}`}
        description={
          outcome === 'completed'
            ? 'This item counts toward your course progress. You can continue to the next lesson.'
            : 'Your mark meets the passing score. No further attempts are required.'
        }
      />
    );
  }

  if (outcome === 'under-review') {
    return (
      <OutcomeBannerShell
        className={cn(
          'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-100',
          className,
        )}
        icon={<AlertCircle className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />}
        title="Waiting for your results"
        description={`Your ${label} is with your instructor. You can’t submit another attempt until grading is published.`}
      />
    );
  }

  if (outcome === 'failed-retry') {
    const attemptsLine =
      attemptsRemaining != null
        ? `${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} left`
        : 'You can try again';

    return (
      <OutcomeBannerShell
        className={cn(
          'border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-100',
          className,
        )}
        icon={<RotateCcw className="h-5 w-5 shrink-0 text-sky-700 dark:text-sky-400" />}
        title={`Try this ${label} again`}
        description={`You didn’t pass yet. ${attemptsLine}.`}
        action={
          onRetry ? (
            <Button type="button" size="sm" onClick={onRetry}>
              Try again
            </Button>
          ) : learnHref ? (
            <Button asChild size="sm">
              <Link href={learnHref}>Open in course</Link>
            </Button>
          ) : null
        }
      />
    );
  }

  return (
    <OutcomeBannerShell
      className={cn(
        'border-border bg-muted/40 text-foreground',
        className,
      )}
      icon={<AlertCircle className="h-5 w-5 shrink-0 text-muted-foreground" />}
      title="No attempts remaining"
      description={`You’ve used all attempts for this ${label}. Review your marks below or contact your instructor.`}
      action={
        learnHref ? (
          <Button asChild variant="outline" size="sm">
            <Link href={learnHref}>View in course</Link>
          </Button>
        ) : null
      }
    />
  );
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function OutcomeBannerShell({
  className,
  icon,
  title,
  description,
  action,
}: {
  className?: string;
  icon: ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col gap-3 rounded-lg border px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between',
        className,
      )}
    >
      <div className="flex gap-3">
        {icon}
        <div className="min-w-0">
          <p className="font-semibold leading-snug">{title}</p>
          <p className="mt-0.5 text-sm leading-relaxed opacity-90">{description}</p>
        </div>
      </div>
      {action ? <div className="shrink-0 sm:pt-0.5">{action}</div> : null}
    </div>
  );
}