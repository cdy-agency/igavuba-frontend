'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { useCourseDetail, usePublishCourse } from '@/hooks/use-courses';
import {
  useApproveCourseReview,
  useCourseReviewComments,
  useResubmitCourseForReview,
  useRequestCourseChanges,
  useSubmitCourseForReview,
} from '@/hooks/use-course-review';
import {
  useApproveCourseRevision,
  useCourseRevisionComments,
  useCourseRevisionCompare,
  useDiscardCourseRevision,
  useRequestCourseRevisionChanges,
  useResubmitCourseRevision,
  useSubmitCourseRevision,
} from '@/hooks/use-course-revision';
import { RoleGuard } from '@/guards/role-guard';
import { UserRole } from '@/types/enum';
import { Button } from '@/components/ui/button';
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
import { CourseBuilderProvider } from '@/components/course-builder/course-builder-context';
import { CourseBuilderDeepLink } from '@/components/course-builder/course-builder-deep-link';
import { CourseRevisionBootstrap } from '@/components/course-builder/course-revision-bootstrap';
import { BuilderHeader } from '@/components/course-builder/builder-header';
import { ModuleSidebar } from '@/components/course-builder/module-sidebar';
import { ContentPanel } from '@/components/course-builder/content-panel';
import { LessonNavFooter } from '@/components/course-builder/lesson-nav-footer';
import { CourseFinalExamPanel } from '@/components/course-builder/course-final-exam-panel';
import { CourseReviewChatSheet } from '@/components/dashboard/course-reviews/course-review-chat-sheet';
import { RequestChangesModal } from '@/components/dashboard/course-reviews/request-changes-modal';
import type { CourseReviewComment } from '@/types/course-review';
import { useCourseBuilder } from '@/components/course-builder/course-builder-context';
import { getApiErrorMessage } from '@/lib/auth';
import { useAuthReady } from '@/hooks/use-auth-ready';
import { useDashboard } from '@/contexts/dashboard-context';
import { getCourseReviewFeedbackContext } from '@/lib/course-review-feedback-context';
import { getCourseRevisionFeedbackContext } from '@/lib/course-revision-feedback-context';
import {
  CourseLifecycleStatus,
  isCourseOwnerEditable,
} from '@/types/course-status';
import { CourseRevisionStatus } from '@/types/course-revision';
import {
  buildInitialPublishCheckpoint,
  buildRevisionWorkspaceCheckpoint,
} from '@/lib/exam-draft-course-publication';
import { useCourseExamDraftPublicationBarrier } from '@/hooks/use-course-exam-draft-publication-barrier';

const BUILDER_ROLES = [UserRole.SUPER_ADMIN, UserRole.INSTITUTION_ADMIN, UserRole.LECTURER];

interface CourseBuilderShellProps {
  slug: string;
}

function CourseBuilderShell({ slug }: CourseBuilderShellProps) {
  const queryClient = useQueryClient();
  const mutationCount = useIsMutating();
  const authReady = useAuthReady();
  const { role, user } = useDashboard();
  const [requestChangesOpen, setRequestChangesOpen] = useState(false);
  const [reviewChatOpen, setReviewChatOpen] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [justPublishedNotice, setJustPublishedNotice] = useState(false);
  const [revisionBootstrapReady, setRevisionBootstrapReady] = useState(false);
  const handleRevisionBootstrapReady = useCallback(() => {
    setRevisionBootstrapReady(true);
  }, []);
  const { data: course, isPending, isError, error, refetch } = useCourseDetail(slug, authReady);
  const { selectedModuleId, viewingFinalExam, builderSaveState } = useCourseBuilder();
  const publishMutation = usePublishCourse();
  const submitReviewMutation = useSubmitCourseForReview();
  const resubmitMutation = useResubmitCourseForReview();
  const approveMutation = useApproveCourseReview();
  const requestChangesMutation = useRequestCourseChanges();
  const submitRevisionMutation = useSubmitCourseRevision();
  const resubmitRevisionMutation = useResubmitCourseRevision();
  const approveRevisionMutation = useApproveCourseRevision();
  const requestRevisionChangesMutation = useRequestCourseRevisionChanges();
  const discardRevisionMutation = useDiscardCourseRevision();

  const isOwner = course ? course.ownerId === user?.id : false;
  const isInstitutionAdmin = role === UserRole.INSTITUTION_ADMIN;
  const isPublishedWithRevision =
    course?.status === CourseLifecycleStatus.PUBLISHED &&
    course.hasUnpublishedChanges &&
    course.revisionStatus;

  const canReviewAsAdmin =
    isInstitutionAdmin && course?.status === CourseLifecycleStatus.UNDER_REVIEW;
  const canReviewRevisionAsAdmin =
    isInstitutionAdmin &&
    isPublishedWithRevision &&
    course?.revisionStatus === CourseRevisionStatus.UNDER_REVIEW;

  const shouldFetchReviewComments =
    course?.status === CourseLifecycleStatus.CHANGES_REQUESTED ||
    (course?.status === CourseLifecycleStatus.UNDER_REVIEW && isInstitutionAdmin);

  const shouldFetchRevisionComments =
    Boolean(isPublishedWithRevision) &&
    (course?.revisionStatus === CourseRevisionStatus.CHANGES_REQUESTED ||
      (course?.revisionStatus === CourseRevisionStatus.UNDER_REVIEW && isInstitutionAdmin));

  const { data: reviewComments } = useCourseReviewComments(
    course?.id ?? '',
    Boolean(course?.id) && shouldFetchReviewComments,
  );

  const { data: revisionComments } = useCourseRevisionComments(
    course?.id ?? '',
    Boolean(course?.id) && shouldFetchRevisionComments,
  );

  const reviewFeedback = reviewComments?.comments ?? [];
  const revisionFeedback = revisionComments?.comments ?? [];
  const activeFeedback = shouldFetchRevisionComments ? revisionFeedback : reviewFeedback;

  const feedbackContext = useMemo(() => {
    if (!course) return null;

    const revisionContext = getCourseRevisionFeedbackContext({
      status: course.status,
      revisionStatus: course.revisionStatus,
      hasUnpublishedChanges: course.hasUnpublishedChanges,
      isOwner,
      role,
      comments: revisionFeedback,
    });

    if (revisionContext) return revisionContext;

    return getCourseReviewFeedbackContext({
      status: course.status,
      isOwner,
      role,
      comments: reviewFeedback,
    });
  }, [course, isOwner, role, reviewFeedback, revisionFeedback]);

  const canResubmit =
    feedbackContext?.showResubmit &&
    activeFeedback.length > 0 &&
    activeFeedback.every((comment: CourseReviewComment) => Boolean(comment.resolvedAt));

  useEffect(() => {
    if (feedbackContext?.autoOpenSheet) {
      setReviewChatOpen(true);
    }
  }, [course?.id, feedbackContext?.autoOpenSheet]);

  useEffect(() => {
    if (!justPublishedNotice) return;
    const timerId = window.setTimeout(() => setJustPublishedNotice(false), 12_000);
    return () => window.clearTimeout(timerId);
  }, [justPublishedNotice]);

  useEffect(() => {
    if (course?.hasUnpublishedChanges) {
      setJustPublishedNotice(false);
    }
  }, [course?.hasUnpublishedChanges]);

  const readOnly = course
    ? !isCourseOwnerEditable(course.status, {
        isOwner,
        hasUnpublishedChanges: course.hasUnpublishedChanges,
        revisionStatus: course.revisionStatus,
      }) ||
      canReviewAsAdmin ||
      canReviewRevisionAsAdmin ||
      (isPublishedWithRevision &&
        course.revisionStatus === CourseRevisionStatus.UNDER_REVIEW &&
        isOwner)
    : false;
  const requireCourseApproval =
    course?.institutionSettings?.requireCourseApproval ?? true;
  const canPublishDirectly =
    !requireCourseApproval &&
    (course?.status === CourseLifecycleStatus.DRAFT ||
      course?.status === CourseLifecycleStatus.CHANGES_REQUESTED) &&
    (isOwner || isInstitutionAdmin);
  const canPublish =
    requireCourseApproval
      ? course?.status === CourseLifecycleStatus.APPROVED && (isOwner || isInstitutionAdmin)
      : canPublishDirectly;

  const hasPendingBuilderSave =
    builderSaveState?.status === 'pending' ||
    builderSaveState?.status === 'saving' ||
    builderSaveState?.status === 'offline';

  const { runWithBarrier: runCourseActionWithExamDraftBarrier, examPublicationPrep } =
    useCourseExamDraftPublicationBarrier({
      course: course ?? null,
      refetchCourse: async () => (await refetch()).data,
      blockWhenBuilderSaving: true,
      builderSavePending: hasPendingBuilderSave,
    });

  const isActionPending =
    examPublicationPrep ||
    publishMutation.isPending ||
    submitReviewMutation.isPending ||
    resubmitMutation.isPending ||
    approveMutation.isPending ||
    requestChangesMutation.isPending ||
    submitRevisionMutation.isPending ||
    resubmitRevisionMutation.isPending ||
    approveRevisionMutation.isPending ||
    requestRevisionChangesMutation.isPending ||
    discardRevisionMutation.isPending;

  const revisionTransitionPending = submitRevisionMutation.isPending ||
    resubmitRevisionMutation.isPending || approveRevisionMutation.isPending ||
    discardRevisionMutation.isPending;

  const hasActiveDraftRevision = Boolean(
    course?.hasUnpublishedChanges && course?.activeRevisionWorkspaceId,
  );

  const canDiscardRevision =
    isOwner &&
    hasActiveDraftRevision &&
    (course?.revisionStatus === CourseRevisionStatus.DRAFT ||
      course?.revisionStatus === CourseRevisionStatus.CHANGES_REQUESTED);

  const { data: revisionCompare } = useCourseRevisionCompare(
    course?.id ?? '',
    Boolean(course?.id) && hasActiveDraftRevision && isOwner,
  );

  const pendingChangeSummary = useMemo(() => {
    const comparison = revisionCompare?.comparison;
    if (!comparison) return null;

    const parts: string[] = [];
    if (comparison.modulesAdded.length) {
      parts.push(`${comparison.modulesAdded.length} module(s) added`);
    }
    if (comparison.modulesRemoved.length) {
      parts.push(`${comparison.modulesRemoved.length} module(s) removed`);
    }
    if (comparison.modulesChanged.length) {
      parts.push(`${comparison.modulesChanged.length} module(s) changed`);
    }
    if (comparison.lessonsChanged.length) {
      parts.push(`${comparison.lessonsChanged.length} lesson change(s)`);
    }
    if (comparison.metadataChanged.length) {
      parts.push('Course details changed');
    }

    return parts.length ? parts.join(' · ') : null;
  }, [revisionCompare?.comparison]);

  const needsRevisionBootstrap =
    Boolean(course) &&
    course!.status === CourseLifecycleStatus.PUBLISHED &&
    isOwner &&
    !readOnly &&
    hasActiveDraftRevision;

  useEffect(() => {
    if (
      course &&
      course.status === CourseLifecycleStatus.PUBLISHED &&
      isOwner &&
      !readOnly &&
      !hasActiveDraftRevision
    ) {
      setRevisionBootstrapReady(true);
    }
  }, [course, isOwner, readOnly, hasActiveDraftRevision]);

  if (!authReady || isPending || (needsRevisionBootstrap && !revisionBootstrapReady)) {
    return (
      <div className="course-builder-page flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        {course && needsRevisionBootstrap ? (
          <CourseRevisionBootstrap
            courseId={course.id}
            courseStatus={course.status}
            hasUnpublishedChanges={Boolean(course.hasUnpublishedChanges)}
            activeRevisionWorkspaceId={course.activeRevisionWorkspaceId}
            isOwner={isOwner}
            readOnly={readOnly}
            onReady={handleRevisionBootstrapReady}
          />
        ) : null}
      </div>
    );
  }

  if (isError || !course) {
    return (
      <div className="course-builder-page flex items-center justify-center p-6">
        <div className="max-w-md text-center">
          <p className="text-sm text-destructive">
            {getApiErrorMessage(error, 'Unable to load course.')}
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/dashboard/courses">Back to courses</Link>
          </Button>
        </div>
      </div>
    );
  }

  const ownerName = course.owner?.name || course.owner?.email || 'Lecturer';

  return (
    <div className="course-builder-page">
      <CourseBuilderDeepLink courseId={course.id} />
      <BuilderHeader
        course={course}
        readOnly={readOnly}
        canPublish={canPublish}
        canPublishDirectly={canPublishDirectly}
        requireCourseApproval={requireCourseApproval}
        canReviewAsAdmin={canReviewAsAdmin}
        canReviewRevisionAsAdmin={canReviewRevisionAsAdmin}
        canResubmit={canResubmit}
        isActionPending={isActionPending || Boolean(hasPendingBuilderSave) || mutationCount > 0}
        isSaving={builderSaveState?.isSaving}
        saveStatusMessage={builderSaveState?.message}
        showFeedbackButton={feedbackContext?.showFeedbackButton}
        feedbackLabel={feedbackContext?.feedbackLabel}
        feedbackBadgeCount={feedbackContext?.badgeCount}
        feedbackBadgeTone={feedbackContext?.badgeTone}
        showResubmit={feedbackContext?.showResubmit}
        onSubmitForReview={() =>
          void runCourseActionWithExamDraftBarrier(
            'publish',
            buildInitialPublishCheckpoint,
            () => submitReviewMutation.mutate(course.id, { onSuccess: () => refetch() }),
          )
        }
        onResubmit={() =>
          void runCourseActionWithExamDraftBarrier(
            'publish',
            buildInitialPublishCheckpoint,
            () => resubmitMutation.mutate(course.id, { onSuccess: () => refetch() }),
          )
        }
        onPublish={() =>
          void runCourseActionWithExamDraftBarrier('publish', buildInitialPublishCheckpoint, () =>
            publishMutation.mutate(course.id, { onSuccess: () => refetch() }),
          )
        }
        onApprove={() =>
          void runCourseActionWithExamDraftBarrier('publish', buildInitialPublishCheckpoint, () =>
            approveMutation.mutate(course.id, { onSuccess: () => refetch() }),
          )
        }
        onApproveRevision={() =>
          void runCourseActionWithExamDraftBarrier(
            'publish',
            buildRevisionWorkspaceCheckpoint,
            () =>
              approveRevisionMutation.mutate(course.id, {
                onSuccess: async () => {
                  setJustPublishedNotice(true);
                  await refetch();
                },
              }),
          )
        }
        onSubmitRevision={() =>
          void runCourseActionWithExamDraftBarrier(
            'publish',
            buildRevisionWorkspaceCheckpoint,
            () =>
              submitRevisionMutation.mutate(course.id, {
                onSuccess: async (response) => {
                  if (response.data?.hasUnpublishedChanges === false) {
                    setJustPublishedNotice(true);
                  }
                  await refetch();
                },
              }),
          )
        }
        onResubmitRevision={() =>
          void runCourseActionWithExamDraftBarrier(
            'publish',
            buildRevisionWorkspaceCheckpoint,
            () =>
              resubmitRevisionMutation.mutate(course.id, {
                onSuccess: async (response) => {
                  if (response.data?.hasUnpublishedChanges === false) {
                    setJustPublishedNotice(true);
                  }
                  await refetch();
                },
              }),
          )
        }
        onRequestChanges={() => setRequestChangesOpen(true)}
        onRequestRevisionChanges={() => setRequestChangesOpen(true)}
        onOpenReviewFeedback={() => setReviewChatOpen(true)}
        canDiscardRevision={canDiscardRevision}
        onDiscardRevision={() => setDiscardDialogOpen(true)}
      />

      <AlertDialog open={discardDialogOpen} onOpenChange={setDiscardDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard draft changes?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes your staged edits. Learners will keep seeing the current
              published version. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={discardRevisionMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={discardRevisionMutation.isPending || Boolean(hasPendingBuilderSave) || mutationCount > 0}
              onClick={(event) => {
                event.preventDefault();
                void runCourseActionWithExamDraftBarrier(
                  'discard',
                  buildRevisionWorkspaceCheckpoint,
                  () =>
                    discardRevisionMutation.mutate(course.id, {
                      onSuccess: () => {
                        setDiscardDialogOpen(false);
                        refetch();
                      },
                    }),
                );
              }}
            >
              {discardRevisionMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Discard draft
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {feedbackContext ? (
        <CourseReviewChatSheet
          open={reviewChatOpen}
          onOpenChange={setReviewChatOpen}
          courseId={course.id}
          status={course.status}
          mode={feedbackContext.mode}
          canReply={feedbackContext.canReply}
          showResubmitFooter={feedbackContext.showResubmit}
          sheetDescription={feedbackContext.sheetDescription}
          ownerName={ownerName}
          revisionMode={shouldFetchRevisionComments}
          onResubmitted={() => refetch()}
          onProtectedResubmit={() =>
            runCourseActionWithExamDraftBarrier(
              'publish',
              shouldFetchRevisionComments
                ? buildRevisionWorkspaceCheckpoint
                : buildInitialPublishCheckpoint,
              () => {
                if (shouldFetchRevisionComments) {
                  resubmitRevisionMutation.mutate(course.id, {
                    onSuccess: () => {
                      setReviewChatOpen(false);
                      void refetch();
                    },
                  });
                  return;
                }
                resubmitMutation.mutate(course.id, {
                  onSuccess: () => {
                    setReviewChatOpen(false);
                    void refetch();
                  },
                });
              },
            )
          }
        />
      ) : null}

      {justPublishedNotice && !course.hasUnpublishedChanges ? (
        <div className="shrink-0 border-b border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-center text-sm text-emerald-950 md:px-6">
          <span className="font-semibold">Published successfully.</span> Learners now see this
          version. When you edit again, a new draft will start automatically.
        </div>
      ) : null}

      {isOwner &&
      course.status === CourseLifecycleStatus.PUBLISHED &&
      !readOnly ? (
        <div className="shrink-0 border-b border-violet-500/20 bg-violet-500/5 px-4 py-2 text-center text-xs text-violet-900 md:px-6">
          {course.hasUnpublishedChanges ? (
            <>
              <span className="font-semibold">Staged draft — learners still see the published version.</span>
              {pendingChangeSummary ? (
                <span className="mt-0.5 block text-violet-800/90">{pendingChangeSummary}</span>
              ) : null}
              <span className="mt-0.5 block">
                {requireCourseApproval
                  ? 'Submit the revision for institution approval when you are ready.'
                  : 'Use “Publish revision” when you are ready to go live.'}
              </span>
            </>
          ) : (
            'You’re viewing the published course. Your next edit starts a new draft until you publish again.'
          )}
        </div>
      ) : null}

      {readOnly &&
      isPublishedWithRevision &&
      course.revisionStatus === CourseRevisionStatus.UNDER_REVIEW ? (
        <div className="shrink-0 border-b border-blue-500/20 bg-blue-500/5 px-4 py-2 text-center text-xs text-blue-800 md:px-6">
          {canReviewRevisionAsAdmin
            ? 'Revision review mode — compare changes below, then approve or request changes. The live course remains available to learners.'
            : 'Your revision is under review. Editing is locked until the institution admin completes the review.'}
        </div>
      ) : null}

      {readOnly && course.status === CourseLifecycleStatus.UNDER_REVIEW ? (
        <div className="shrink-0 border-b border-blue-500/20 bg-blue-500/5 px-4 py-2 text-center text-xs text-blue-800 md:px-6">
          {canReviewAsAdmin
            ? 'Review mode — preview the course content below, then approve or request changes.'
            : 'This course is under review. Editing is locked until the institution admin completes the review.'}
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="course-builder-body min-h-0 flex-1">
          <ModuleSidebar
            courseId={course.id}
            courseSlug={course.slug}
            courseStatus={course.status}
            readOnly={readOnly || revisionTransitionPending}
            onFinalExamChanged={() => refetch()}
          />

          <div className="course-builder-main">
            <div className="course-builder-content-scroll custom-scrollbar custom-scrollbar-muted px-0 py-0">
              {viewingFinalExam ? (
                <CourseFinalExamPanel
                  courseId={course.id}
                  courseSlug={course.slug}
                  courseStatus={course.status}
                  hasUnpublishedChanges={course.hasUnpublishedChanges}
                  revisionStatus={course.revisionStatus}
                  requireCourseApproval={requireCourseApproval}
                  readOnly={readOnly || revisionTransitionPending}
                  canResubmit={canResubmit}
                  isSubmittingRevision={submitRevisionMutation.isPending || resubmitRevisionMutation.isPending}
                  onSubmitRevision={() =>
                    void runCourseActionWithExamDraftBarrier(
                      'publish',
                      buildRevisionWorkspaceCheckpoint,
                      () => submitRevisionMutation.mutate(course.id, { onSuccess: () => refetch() }),
                    )
                  }
                  onResubmitRevision={() =>
                    void runCourseActionWithExamDraftBarrier(
                      'publish',
                      buildRevisionWorkspaceCheckpoint,
                      () =>
                        resubmitRevisionMutation.mutate(course.id, { onSuccess: () => refetch() }),
                    )
                  }
                  onFinalExamChanged={() => refetch()}
                />
              ) : (
                <ContentPanel moduleId={selectedModuleId} courseSlug={course.slug} readOnly={readOnly || revisionTransitionPending} />
              )}
            </div>
            <LessonNavFooter courseId={course.id} />
          </div>
        </div>
      </div>

      <RequestChangesModal
        open={requestChangesOpen}
        onOpenChange={setRequestChangesOpen}
        isSubmitting={
          shouldFetchRevisionComments
            ? requestRevisionChangesMutation.isPending
            : requestChangesMutation.isPending
        }
        onSubmit={(comments) => {
          if (shouldFetchRevisionComments) {
            requestRevisionChangesMutation.mutate(
              { courseId: course.id, comments },
              {
                onSuccess: () => {
                  setRequestChangesOpen(false);
                  refetch();
                },
              },
            );
            return;
          }

          requestChangesMutation.mutate(
            { courseId: course.id, comments },
            {
              onSuccess: () => {
                setRequestChangesOpen(false);
                refetch();
              },
            },
          );
        }}
      />
    </div>
  );
}

export function CourseBuilderPage({ slug }: CourseBuilderShellProps) {
  return (
    <RoleGuard allowedRoles={BUILDER_ROLES}>
      <CourseBuilderProvider>
        <Suspense
          fallback={
            <div className="course-builder-page flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          }
        >
          <CourseBuilderShell slug={slug} />
        </Suspense>
      </CourseBuilderProvider>
    </RoleGuard>
  );
}
