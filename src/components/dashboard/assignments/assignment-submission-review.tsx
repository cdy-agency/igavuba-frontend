'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, ExternalLink, Loader2 } from 'lucide-react';
import { DocumentFileIcon } from '@/components/shared/document-file-icon';
import {
  fileNameFromUrl,
  getSubmissionFileUrls,
} from '@/lib/assignment-submission-files';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { TiptapContent } from '@/components/editor/TiptapContent';
import {
  useAssignmentSubmission,
  usePublishAssignmentGrade,
  useSaveAssignmentGrade,
} from '@/hooks/use-assignment-submission';
import { gradeAssignmentSubmissionSchema } from '@/schema/assignment-submission.schema';
import { AssignmentSubmissionStatus } from '@/types/assignment.types';
import { buildAssessmentsPath } from '@/lib/course-builder-navigation';
import { GrantAttemptActions } from '@/components/academic/grant-attempt-actions';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { GradingStatusBanner } from '@/components/dashboard/assessments/grading-status-banner';

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function AssignmentSubmissionReview({
  assignmentId,
  submissionId,
  embedded = false,
  highlightUngraded = false,
}: {
  assignmentId: string;
  submissionId: string;
  embedded?: boolean;
  highlightUngraded?: boolean;
}) {
  const { data, isPending } = useAssignmentSubmission(submissionId, Boolean(submissionId));
  const saveGrade = useSaveAssignmentGrade(assignmentId);
  const publishGrade = usePublishAssignmentGrade(assignmentId);

  const maxScore = data?.assignment.maxScore ?? 100;
  const gradeSchema = useMemo(() => gradeAssignmentSubmissionSchema(maxScore), [maxScore]);

  const [score, setScore] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!data?.submission) return;
    setScore(data.submission.score?.toString() ?? '');
    setFeedback(data.submission.feedback ?? '');
  }, [data?.submission]);

  const handleSaveGrade = async () => {
    const validation = gradeSchema.safeParse({ score, feedback });
    if (!validation.success) {
      toast.error(validation.error.issues[0]?.message ?? 'Invalid grade');
      return;
    }

    await saveGrade.mutateAsync({
      submissionId,
      payload: validation.data,
    });
  };

  const handlePublish = async () => {
    await publishGrade.mutateAsync(submissionId);
  };

  if (isPending) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-lg border px-6 py-12 text-center text-sm text-muted-foreground">
        Submission not found.
      </div>
    );
  }

  const { assignment, submission } = data;
  const isPublished = submission.status === AssignmentSubmissionStatus.PUBLISHED;
  const needsGrade =
    highlightUngraded &&
    !isPublished &&
    (submission.status === AssignmentSubmissionStatus.SUBMITTED || submission.score == null);

  return (
    <div className="space-y-4">
      {!embedded ? (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href={buildAssessmentsPath('assignments')} className="hover:text-foreground">
              Assessments
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span>Assignments</span>
            <ChevronRight className="h-4 w-4" />
            <Link
              href={`/dashboard/assignments/${assignmentId}/submissions`}
              className="hover:text-foreground"
            >
              Submissions
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="font-medium text-foreground">Review</span>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{assignment.title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Attempt {submission.attemptNumber} · {submission.status}
              </p>
            </div>
            <GrantAttemptActions
              assessmentId={assignment.assessmentId}
              learnerProfileId={submission.learner.id}
              learnerName={submission.learner.name}
              assessmentTitle={assignment.title}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-foreground">
              {submission.learner.name ?? submission.learner.email}
            </span>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">
              Attempt {submission.attemptNumber} · {submission.status}
            </span>
          </div>
          <GrantAttemptActions
            assessmentId={assignment.assessmentId}
            learnerProfileId={submission.learner.id}
            learnerName={submission.learner.name}
            assessmentTitle={assignment.title}
          />
        </div>
      )}

      {needsGrade ? (
        <GradingStatusBanner>
          Waiting for your score — add points and feedback, then publish when ready.
        </GradingStatusBanner>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4 rounded-lg border bg-card p-4 shadow-sm sm:p-5">
          {embedded ? (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>
                <span className="font-medium text-foreground">Submitted</span>{' '}
                {formatDate(submission.submittedAt)}
              </span>
              <span>
                <span className="font-medium text-foreground">Attempt</span> {submission.attemptNumber}
              </span>
            </div>
          ) : (
            <>
              <div>
                <h2 className="text-base font-semibold">Student information</h2>
                <p className="mt-1 font-medium">{submission.learner.name ?? submission.learner.email}</p>
                <p className="text-sm text-muted-foreground">{submission.learner.email}</p>
              </div>
              <div className="grid gap-2 text-sm sm:grid-cols-2">
                <p>
                  <span className="text-muted-foreground">Submitted:</span>{' '}
                  {formatDate(submission.submittedAt)}
                </p>
                <p>
                  <span className="text-muted-foreground">Attempt:</span> {submission.attemptNumber}
                </p>
                <p>
                  <span className="text-muted-foreground">Graded:</span>{' '}
                  {formatDate(submission.gradedAt)}
                </p>
                <p>
                  <span className="text-muted-foreground">Published:</span>{' '}
                  {formatDate(submission.publishedAt)}
                </p>
              </div>
            </>
          )}

          {submission.textAnswer ? (
            <div>
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Submitted text
              </h3>
              <div className="rounded-md border p-3">
                <TiptapContent
                  html={submission.textAnswer}
                  className="text-sm text-foreground course-content-font"
                />
              </div>
            </div>
          ) : null}

          {(() => {
            const files: string[] = getSubmissionFileUrls(submission);
            if (!files.length) return null;

            return (
              <div>
                <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Uploaded file{files.length > 1 ? 's' : ''}
                </h3>
                <ul className="space-y-2">
                  {files.map((url, index) => (
                    <li key={`${submission.id}-grade-file-${index}`}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 rounded-lg border border-border/60 bg-background px-3 py-2.5 transition-colors hover:border-primary/30 hover:bg-primary/5"
                      >
                        <DocumentFileIcon fileNameOrUrl={url} size={28} />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                          {fileNameFromUrl(url)}
                        </span>
                        <ExternalLink className="h-4 w-4 shrink-0 text-primary" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })()}

          {submission.linkUrl ? (
            <div>
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Submitted link
              </h3>
              <a
                href={submission.linkUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
              >
                View submitted link
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : null}
        </div>

        <div
          className={cn(
            'space-y-4 rounded-lg border bg-card p-5 shadow-sm',
            needsGrade && 'border-amber-400 ring-2 ring-amber-200/80',
          )}
        >
          <div>
            <h2 className="text-base font-semibold">Grade</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Pass {assignment.passingScore}% · Max {maxScore}
            </p>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="submission-score">Score</Label>
              <Input
                id="submission-score"
                type="number"
                min={0}
                max={maxScore}
                value={score}
                placeholder={`Enter score (0–${maxScore})`}
                onChange={(event) => setScore(event.target.value)}
                disabled={isPublished || saveGrade.isPending}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="submission-feedback">Feedback</Label>
              <Textarea
                id="submission-feedback"
                value={feedback}
                placeholder="Optional feedback for the learner…"
                onChange={(event) => setFeedback(event.target.value)}
                rows={5}
                disabled={isPublished || saveGrade.isPending}
              />
            </div>
          </div>

          {submission.passed !== null && submission.score !== null ? (
            <div className="rounded-md border bg-muted/20 p-3 text-sm">
              <p className="font-medium">
                {submission.passed ? 'Pass' : 'Fail'} · Score {submission.score}/{maxScore}
              </p>
              {submission.grader ? (
                <p className="mt-1 text-muted-foreground">
                  Graded by {submission.grader.name ?? submission.grader.email}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveGrade}
              disabled={isPublished || saveGrade.isPending}
            >
              {saveGrade.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save Grade
            </Button>
            <Button
              type="button"
              onClick={handlePublish}
              disabled={isPublished || publishGrade.isPending}
            >
              {publishGrade.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Publish Result
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
