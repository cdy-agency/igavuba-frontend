'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LearnerContentSkeleton } from '@/components/learn/learner-skeleton';
import { AssessmentFooter } from '@/components/learn/assessment-footer';
import Link from 'next/link';
import {
  Calendar,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import {
  AssignmentFileUploadZone,
  ASSIGNMENT_UPLOAD_MAX_FILES,
} from '@/components/content/assignment-file-upload-zone';
import { AssignmentSubmissionCard } from '@/components/content/assignment-submission-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { uploadFile } from '@/api/upload';
import TiptapEditor from '@/components/editor/TiptapEditor';
import { TiptapContent } from '@/components/editor/TiptapContent';
import {
  useDeleteAssignmentSubmission,
  useMyAssignmentSubmissions,
  useSubmitAssignment,
} from '@/hooks/use-assignment-submission';
import { submitAssignmentSchema, hasRichTextContent } from '@/schema/assignment-submission.schema';
import type { AssignmentSubmission } from '@/types/assignment-submission.types';
import { AssignmentSubmissionType, AssignmentSubmissionStatus } from '@/types/assignment.types';
import type { LearningAssignmentContent } from '@/types/assignment.types';
import { getApiErrorMessage } from '@/lib/auth';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  LearnerAssessmentOutcomeBanner,
  type LearnerAssessmentOutcome,
} from '@/components/learn/learner-assessment-outcome-banner';

interface AssignmentPlayerProps {
  assignmentId: string;
  courseId: string;
  courseSlug?: string;
  contentId?: string;
  title: string;
  description?: string | null;
  assignmentMeta: LearningAssignmentContent;
  isCompleted?: boolean;
  onComplete?: () => void;
  onContinue?: () => void;
  onPrevious?: () => void;
  footerTarget?: HTMLElement | null;
  onProgressUpdated?: (progress: number) => void;
  continueBlockMessage?: string | null;
}

function formatDueDate(value: string | null) {
  if (!value) return 'No due date';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function parseSubmissionTypes(value: unknown): AssignmentSubmissionType[] {
  if (!Array.isArray(value) || value.length === 0) {
    return [AssignmentSubmissionType.TEXT];
  }
  return value as AssignmentSubmissionType[];
}

export function AssignmentPlayer({
  assignmentId,
  courseId,
  courseSlug,
  contentId,
  description,
  assignmentMeta,
  isCompleted,
  onComplete,
  onContinue,
  onPrevious,
  footerTarget,
  onProgressUpdated,
  continueBlockMessage,
}: AssignmentPlayerProps) {
  const { data: history, isPending } = useMyAssignmentSubmissions(
    assignmentId,
    courseId,
  );
  const submitAssignment = useSubmitAssignment(assignmentId, courseId, courseSlug);
  const deleteSubmission = useDeleteAssignmentSubmission(
    assignmentId,
    courseId,
    courseSlug,
  );

  const [textAnswer, setTextAnswer] = useState('<p></p>');
  const [fileUrls, setFileUrls] = useState<string[]>([]);
  const [linkUrl, setLinkUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [continueError, setContinueError] = useState<string | null>(null);
  const [submissionToDelete, setSubmissionToDelete] = useState<AssignmentSubmission | null>(
    null,
  );

  const enabledTypes = useMemo(
    () => parseSubmissionTypes(assignmentMeta.submissionTypes),
    [assignmentMeta.submissionTypes],
  );

  const attemptsRemaining = history?.attemptsRemaining ?? assignmentMeta.maxAttempts;
  const canSubmit = attemptsRemaining > 0;
  const latestGrade = history?.latestGrade?.grade;
  const maxScore = history?.maxScore ?? assignmentMeta.maxScore ?? 100;
  const isUnderReview = Boolean(
    history?.submissions?.some(
      (entry: AssignmentSubmission) =>
        entry.status === AssignmentSubmissionStatus.SUBMITTED ||
        entry.status === AssignmentSubmissionStatus.GRADED,
    ),
  );
  const hasPassed =
    latestGrade?.passed === true ||
    Boolean(
      history?.submissions?.some(
        (entry: AssignmentSubmission) =>
          entry.status === AssignmentSubmissionStatus.PUBLISHED &&
          entry.grade?.passed === true,
      ),
    );
  const hasFailedPublished = latestGrade?.passed === false;
  const contentCompleted = isCompleted || history?.contentCompleted === true;
  const hasSubmitted = (history?.submissions?.length ?? 0) > 0;
  // Re-attempt only after a published fail (or first attempt). Never while under review or after pass.
  const showSubmissionForm = canSubmit && !isUnderReview && !hasPassed;

  const outcomeBanner: LearnerAssessmentOutcome | null = (() => {
    if (isUnderReview) return 'under-review';
    if (hasPassed) return 'passed';
    if (contentCompleted && !hasFailedPublished && !hasPassed && hasSubmitted) return 'completed';
    if (hasFailedPublished && canSubmit) return 'failed-retry';
    if (hasFailedPublished && !canSubmit) return 'failed-exhausted';
    return null;
  })();
  const gradedSubmissions = useMemo(
    () =>
      (history?.submissions ?? []).filter(
        (entry: AssignmentSubmission) =>
          entry.status === AssignmentSubmissionStatus.PUBLISHED &&
          entry.grade?.score != null,
      ),
    [history?.submissions],
  );
  const bestSubmissionId = useMemo(() => {
    if (!gradedSubmissions.length) return null;
    return gradedSubmissions.reduce((best: AssignmentSubmission, entry: AssignmentSubmission) => {
      const bestScore = best.grade?.score ?? -1;
      const entryScore = entry.grade?.score ?? -1;
      return entryScore > bestScore ? entry : best;
    }).id;
  }, [gradedSubmissions]);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string | null>(null);
  const selectedSubmission =
    (history?.submissions ?? []).find(
      (entry: AssignmentSubmission) => entry.id === selectedSubmissionId,
    ) ?? null;
  const submissionFormRef = useRef<HTMLDivElement | null>(null);
  const lastReportedProgressRef = useRef<number | null>(null);
  const onProgressUpdatedRef = useRef(onProgressUpdated);
  onProgressUpdatedRef.current = onProgressUpdated;

  useEffect(() => {
    if (continueBlockMessage) {
      setContinueError(continueBlockMessage);
    }
  }, [continueBlockMessage, assignmentId]);

  useEffect(() => {
    lastReportedProgressRef.current = null;
  }, [assignmentId]);

  useEffect(() => {
    if (
      !history?.contentCompleted ||
      history.courseProgress === undefined ||
      !onProgressUpdatedRef.current
    ) {
      return;
    }

    if (lastReportedProgressRef.current === history.courseProgress) {
      return;
    }

    lastReportedProgressRef.current = history.courseProgress;
    onProgressUpdatedRef.current(history.courseProgress);
  }, [history?.contentCompleted, history?.courseProgress]);

  const handleFilesUpload = async (files: File[]) => {
    if (!files.length) return;

    if (fileUrls.length + files.length > ASSIGNMENT_UPLOAD_MAX_FILES) {
      toast.error(`You can attach up to ${ASSIGNMENT_UPLOAD_MAX_FILES} files per submission.`);
      return;
    }

    setUploading(true);
    try {
      const uploaded = await Promise.all(files.map((file) => uploadFile(file)));
      setFileUrls((current) => [...current, ...uploaded]);
      toast.success(
        uploaded.length === 1 ? 'File uploaded successfully.' : `${uploaded.length} files uploaded.`,
      );
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Unable to upload file.'));
    } finally {
      setUploading(false);
    }
  };

  const removePendingFile = (index: number) => {
    setFileUrls((current) => current.filter((_, fileIndex) => fileIndex !== index));
  };

  const handleSubmit = async () => {
    const validation = submitAssignmentSchema.safeParse({
      textAnswer,
      fileUrls,
      linkUrl,
      enabledTypes,
    });

    if (!validation.success) {
      const message = validation.error.issues[0]?.message ?? 'Invalid submission';
      setFormError(message);
      toast.error(message);
      return;
    }

    setFormError(null);
    setContinueError(null);

    try {
      const response = await submitAssignment.mutateAsync({
        textAnswer: hasRichTextContent(textAnswer) ? textAnswer : undefined,
        fileUrls: fileUrls.length > 0 ? fileUrls : undefined,
        linkUrl: linkUrl.trim() || undefined,
      });
      if (response.data.markedComplete && response.data.courseProgress !== undefined) {
        onProgressUpdated?.(response.data.courseProgress);
      }
      setTextAnswer('<p></p>');
      setFileUrls([]);
      setLinkUrl('');
    } catch {
      // toast handled in hook
    }
  };

  const handleContinue = () => {
    if (contentCompleted) {
      setContinueError(null);
      onContinue?.();
      return;
    }

    if (!hasSubmitted) {
      setContinueError('Submit this assignment before continuing to the next lesson.');
      return;
    }

    setContinueError(null);

    if (onComplete) {
      onComplete();
      return;
    }

    onContinue?.();
  };

  const handleDeleteSubmission = async () => {
    if (!submissionToDelete) return;

    try {
      const response = await deleteSubmission.mutateAsync(submissionToDelete.id);
      if (response.data.courseProgress !== undefined) {
        onProgressUpdated?.(response.data.courseProgress);
      }
      setSubmissionToDelete(null);
    } catch {
      // toast handled in hook
    }
  };

  if (isPending) {
    return <LearnerContentSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2 border-l-4 border-blue-500 bg-blue-50/60 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">Assignment</h2>
        {description ? <p className="text-muted-foreground">{description}</p> : null}
      </div>

      <div className="grid gap-5 border-y border-slate-200 py-5 sm:grid-cols-3 sm:gap-8">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Due date</p>
          <p className="mt-1 flex items-center gap-2 font-medium">
            <Calendar className="h-4 w-4" />
            {formatDueDate(assignmentMeta.dueDate)}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Attempts remaining</p>
          <p className="mt-1 text-2xl font-semibold">{attemptsRemaining}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Passing score</p>
          <p className="mt-1 text-2xl font-semibold">{assignmentMeta.passingScore}%</p>
        </div>
      </div>

      {assignmentMeta.instructions ? (
        <div className="border-b border-slate-200 pb-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Instructions
          </p>
          <div className="mt-2">
            <TiptapContent
              html={assignmentMeta.instructions}
              className="text-sm text-foreground course-content-font"
            />
          </div>
        </div>
      ) : null}

      {outcomeBanner ? (
        <LearnerAssessmentOutcomeBanner
          kind="assignment"
          outcome={outcomeBanner}
          courseSlug={courseSlug}
          contentId={contentId}
          attemptsRemaining={attemptsRemaining}
          onRetry={
            outcomeBanner === 'failed-retry'
              ? () =>
                  submissionFormRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  })
              : undefined
          }
        />
      ) : null}

      {latestGrade ? (
        <div
          className={cn(
            'rounded-lg border p-5',
            latestGrade.passed
              ? 'border-emerald-200 bg-emerald-50'
              : 'border-destructive/30 bg-destructive/5',
          )}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Your marks
          </p>
          <p className="mt-2 text-2xl font-semibold">
            {latestGrade.score}/{maxScore}
            {latestGrade.score != null && maxScore > 0 ? (
              <span className="ml-2 text-base font-medium text-muted-foreground">
                ({Math.round((latestGrade.score / maxScore) * 100)}%)
              </span>
            ) : null}
          </p>
          <p className="mt-1 text-sm font-medium">
            {latestGrade.passed ? 'Passed' : 'Did not pass'} · {latestGrade.passingScore}% required
            to pass
          </p>
          {latestGrade.publishedAt ? (
            <p className="mt-1 text-sm text-muted-foreground">
              Published {formatDueDate(latestGrade.publishedAt)}
            </p>
          ) : null}
          {latestGrade.feedback ? (
            <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
              {latestGrade.feedback}
            </p>
          ) : null}
        </div>
      ) : null}

      {gradedSubmissions.length > 0 ? (
        <div className="space-y-3 border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Attempt marks</h3>
            {!canSubmit ? (
              <p className="text-xs text-muted-foreground">
                No attempts left · tap an attempt for details
              </p>
            ) : null}
          </div>
          <div className="space-y-2">
            {gradedSubmissions.map((submission: AssignmentSubmission) => {
              const score = submission.grade?.score ?? 0;
              const submissionMax = submission.grade?.maxScore ?? maxScore;
              const percentage =
                submissionMax > 0 ? Math.round((score / submissionMax) * 100) : 0;
              const isBest = submission.id === bestSubmissionId;
              const isSelected = submission.id === selectedSubmissionId;

              return (
                <button
                  key={submission.id}
                  type="button"
                  onClick={() =>
                    setSelectedSubmissionId((current) =>
                      current === submission.id ? null : submission.id,
                    )
                  }
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-left transition-colors hover:bg-muted/40',
                    isBest ? 'border-emerald-300 bg-emerald-50/60' : 'border-border',
                    isSelected && 'ring-2 ring-primary/30',
                  )}
                >
                  <div>
                    <p className="text-sm font-medium">
                      Attempt {submission.attemptNumber}
                      {isBest ? ' · Best' : ''}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {submission.submittedAt
                        ? formatDueDate(submission.submittedAt)
                        : 'Submitted'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={cn(
                        'text-sm font-semibold',
                        submission.grade?.passed ? 'text-emerald-600' : 'text-destructive',
                      )}
                    >
                      {score}/{submissionMax} · {percentage}%
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {submission.grade?.passed ? 'Passed' : 'Failed'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          {selectedSubmission?.grade ? (
            <div className="rounded-md border bg-muted/20 p-3 text-sm">
              <p className="font-medium">
                Attempt {selectedSubmission.attemptNumber} details
                {selectedSubmission.id === bestSubmissionId ? ' · Highest mark' : ''}
              </p>
              <p className="mt-1">
                Score: {selectedSubmission.grade.score}/{selectedSubmission.grade.maxScore ?? maxScore}
              </p>
              {selectedSubmission.grade.feedback ? (
                <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                  {selectedSubmission.grade.feedback}
                </p>
              ) : (
                <p className="mt-2 text-muted-foreground">No written feedback for this attempt.</p>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {showSubmissionForm ? (
        <div ref={submissionFormRef} className="space-y-5 border-t border-slate-200 pt-6">
          <h3 className="text-lg font-semibold">
            {hasFailedPublished ? 'Try again' : 'Submit your work'}
          </h3>

          {hasFailedPublished ? (
            <p className="text-sm text-muted-foreground">
              Your previous attempt did not pass. Submit a new attempt ({attemptsRemaining} remaining).
            </p>
          ) : null}

          {enabledTypes.includes(AssignmentSubmissionType.TEXT) ? (
            <div className="space-y-1.5">
              <Label>Text response</Label>
              <TiptapEditor
                name="assignment-text-response"
                content={textAnswer}
                onChange={setTextAnswer}
                placeholder="Write your answer here..."
                compact
                toolbar="minimal"
                allowInserts={false}
                stickyToolbar={false}
              />
            </div>
          ) : null}

          {enabledTypes.includes(AssignmentSubmissionType.FILE) ? (
            <AssignmentFileUploadZone
              fileUrls={fileUrls}
              uploading={uploading}
              disabled={submitAssignment.isPending}
              onFilesSelected={handleFilesUpload}
              onRemove={removePendingFile}
            />
          ) : null}

          {enabledTypes.includes(AssignmentSubmissionType.LINK) ? (
            <div className="space-y-1.5">
              <Label htmlFor="assignment-link">Submission link</Label>
              <Input
                id="assignment-link"
                value={linkUrl}
                onChange={(event) => setLinkUrl(event.target.value)}
                placeholder="https://..."
              />
            </div>
          ) : null}

          {formError ? <p className="text-sm text-destructive">{formError}</p> : null}

          <Button
            type="button"
            onClick={handleSubmit}
            disabled={submitAssignment.isPending || uploading}
          >
            {submitAssignment.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            Submit {hasFailedPublished ? 'new attempt' : 'Assignment'}
          </Button>
        </div>
      ) : !canSubmit && !hasPassed && !isUnderReview ? (
        <div className="rounded-lg border border-dashed px-6 py-8 text-center text-sm text-muted-foreground">
          You have used all available attempts for this assignment.
        </div>
      ) : null}

      {history?.submissions?.length ? (
        <div className="space-y-3">
          <div>
            <h3 className="text-lg font-semibold text-foreground">Your submissions</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Review what you have sent for this assignment.
            </p>
          </div>
          <div className="space-y-3">
            {history.submissions.map((submission: AssignmentSubmission) => (
              <AssignmentSubmissionCard
                key={submission.id}
                submission={submission}
                maxScore={maxScore}
                bestSubmissionId={bestSubmissionId}
                deleteDisabled={deleteSubmission.isPending}
                onDelete={
                  submission.deletable
                    ? () => setSubmissionToDelete(submission)
                    : undefined
                }
              />
            ))}
          </div>
        </div>
      ) : null}

      <AssessmentFooter target={footerTarget} onPrevious={onPrevious} message={continueError}>
        {contentCompleted ? (
          <div className="inline-flex items-center gap-2 text-sm text-emerald-600">
            <CheckCircle2 className="h-4 w-4" />
            Assignment completed
          </div>
        ) : null}
        <Button type="button" onClick={handleContinue}>
          Continue Learning
        </Button>
      </AssessmentFooter>

      <AlertDialog
        open={submissionToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setSubmissionToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this attempt?</AlertDialogTitle>
            <AlertDialogDescription>
              Attempt {submissionToDelete?.attemptNumber} will be removed and you will get that
              attempt back. This cannot be undone. Graded submissions cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteSubmission.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteSubmission.isPending}
              onClick={(event) => {
                event.preventDefault();
                void handleDeleteSubmission();
              }}
            >
              {deleteSubmission.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Delete attempt
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
