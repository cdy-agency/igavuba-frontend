'use client';

import {
  CalendarClock,
  ExternalLink,
  Link2,
  Trash2,
  Trophy,
} from 'lucide-react';
import { TiptapContent } from '@/components/editor/TiptapContent';
import { DocumentFileIcon } from '@/components/shared/document-file-icon';
import { Button } from '@/components/ui/button';
import {
  fileNameFromUrl,
  getSubmissionFileUrls,
} from '@/lib/assignment-submission-files';
import type { AssignmentSubmission } from '@/types/assignment-submission.types';
import { AssignmentSubmissionStatus } from '@/types/assignment.types';
import { cn } from '@/lib/utils';

function formatSubmittedAt(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function statusLabel(status: AssignmentSubmissionStatus) {
  switch (status) {
    case AssignmentSubmissionStatus.SUBMITTED:
      return 'Submitted';
    case AssignmentSubmissionStatus.GRADED:
      return 'Under review';
    case AssignmentSubmissionStatus.PUBLISHED:
      return 'Graded';
    case AssignmentSubmissionStatus.DRAFT:
      return 'Draft';
    default:
      return status;
  }
}

function statusTone(status: AssignmentSubmissionStatus) {
  switch (status) {
    case AssignmentSubmissionStatus.SUBMITTED:
      return 'border-primary/25 bg-primary/10 text-primary';
    case AssignmentSubmissionStatus.GRADED:
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case AssignmentSubmissionStatus.PUBLISHED:
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    default:
      return 'border-border bg-muted text-muted-foreground';
  }
}

interface AssignmentSubmissionCardProps {
  submission: AssignmentSubmission;
  maxScore: number;
  bestSubmissionId?: string | null;
  onDelete?: () => void;
  deleteDisabled?: boolean;
}

export function AssignmentSubmissionCard({
  submission,
  maxScore,
  bestSubmissionId,
  onDelete,
  deleteDisabled,
}: AssignmentSubmissionCardProps) {
  const files = getSubmissionFileUrls(submission);
  const isBest = submission.id === bestSubmissionId;
  const grade = submission.grade;

  return (
    <article className="overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/50 bg-muted/15 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            Attempt {submission.attemptNumber}
            {isBest ? (
              <span className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                <Trophy className="h-3.5 w-3.5" />
                Best
              </span>
            ) : null}
          </p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarClock className="h-3.5 w-3.5 shrink-0" />
            Submitted {formatSubmittedAt(submission.submittedAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
              statusTone(submission.status),
            )}
          >
            {statusLabel(submission.status)}
          </span>
          {submission.deletable && onDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={deleteDisabled}
              onClick={onDelete}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              Delete
            </Button>
          ) : null}
        </div>
      </div>

      <div className="space-y-4 p-4">
        {grade?.score != null ? (
          <div
            className={cn(
              'rounded-lg border px-3 py-2.5',
              grade.passed
                ? 'border-emerald-200 bg-emerald-50/80'
                : 'border-destructive/25 bg-destructive/5',
            )}
          >
            <p
              className={cn(
                'text-sm font-semibold',
                grade.passed ? 'text-emerald-700' : 'text-destructive',
              )}
            >
              Mark: {grade.score}/{grade.maxScore ?? maxScore}
              {grade.passed ? ' · Passed' : ' · Did not pass'}
            </p>
          </div>
        ) : null}

        {submission.textAnswer ? (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Written response
            </p>
            <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
              <TiptapContent
                html={submission.textAnswer}
                className="text-sm text-foreground course-content-font"
              />
            </div>
          </div>
        ) : null}

        {files.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Attached files ({files.length})
            </p>
            <ul className="space-y-2">
              {files.map((url, index) => (
                <li key={`${submission.id}-file-${index}`}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 rounded-lg border border-border/60 bg-background px-3 py-2.5 transition-colors hover:border-primary/30 hover:bg-primary/5"
                  >
                    <DocumentFileIcon fileNameOrUrl={url} size={28} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {fileNameFromUrl(url)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {files.length > 1 ? `File ${index + 1}` : 'Uploaded file'}
                      </span>
                    </span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-primary" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {submission.linkUrl ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Submitted link
            </p>
            <a
              href={submission.linkUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 rounded-lg border border-border/60 bg-background px-3 py-2.5 transition-colors hover:border-primary/30 hover:bg-primary/5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Link2 className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-primary">
                {submission.linkUrl}
              </span>
              <ExternalLink className="h-4 w-4 shrink-0 text-primary" />
            </a>
          </div>
        ) : null}
      </div>
    </article>
  );
}