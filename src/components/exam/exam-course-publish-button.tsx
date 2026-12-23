'use client';

import { useMemo } from 'react';
import { Loader2, Send } from 'lucide-react';
import { useIsMutating } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useDashboard } from '@/contexts/dashboard-context';
import { useAuthReady } from '@/hooks/use-auth-ready';
import { useCourseDetail, usePublishCourse } from '@/hooks/use-courses';
import {
  useResubmitCourseForReview,
  useSubmitCourseForReview,
} from '@/hooks/use-course-review';
import {
  useCourseRevisionComments,
  useResubmitCourseRevision,
  useSubmitCourseRevision,
} from '@/hooks/use-course-revision';
import { CourseRevisionStatus } from '@/types/course-revision';
import { useCourseExamDraftPublicationBarrier } from '@/hooks/use-course-exam-draft-publication-barrier';
import {
  buildInitialPublishCheckpoint,
  buildRevisionWorkspaceCheckpoint,
} from '@/lib/exam-draft-course-publication';
import { resolveCourseOwnerPublishUiAction } from '@/lib/course-owner-publish-action';
import { getCourseReviewFeedbackContext } from '@/lib/course-review-feedback-context';
import { getCourseRevisionFeedbackContext } from '@/lib/course-revision-feedback-context';
import type { CourseReviewComment } from '@/types/course-review';
import { CourseLifecycleStatus } from '@/types/course-status';
import { cn } from '@/lib/utils';
import { useCourseReviewComments } from '@/hooks/use-course-review';

interface ExamCoursePublishButtonProps {
  courseSlug: string;
  examSyncBlocking: boolean;
  onSuccess?: () => void;
}

export function ExamCoursePublishButton({
  courseSlug,
  examSyncBlocking,
  onSuccess,
}: ExamCoursePublishButtonProps) {
  const authReady = useAuthReady();
  const { role, user } = useDashboard();
  const { data: course, refetch } = useCourseDetail(courseSlug, authReady && Boolean(courseSlug));
  const mutationCount = useIsMutating();

  const publishMutation = usePublishCourse();
  const submitReviewMutation = useSubmitCourseForReview();
  const resubmitMutation = useResubmitCourseForReview();
  const submitRevisionMutation = useSubmitCourseRevision();
  const resubmitRevisionMutation = useResubmitCourseRevision();

  const isOwner = course ? course.ownerId === user?.id : false;
  const isPublishedWithRevision =
    course?.status === CourseLifecycleStatus.PUBLISHED &&
    course.hasUnpublishedChanges &&
    course.revisionStatus;

  const shouldFetchReviewComments =
    course?.status === CourseLifecycleStatus.CHANGES_REQUESTED;

  const shouldFetchRevisionComments = Boolean(
    isPublishedWithRevision &&
      course?.revisionStatus === CourseRevisionStatus.CHANGES_REQUESTED,
  );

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
    Boolean(feedbackContext?.showResubmit) &&
    activeFeedback.length > 0 &&
    activeFeedback.every((comment: CourseReviewComment) => Boolean(comment.resolvedAt));

  const requireCourseApproval = course?.institutionSettings?.requireCourseApproval ?? true;

  const uiAction = course
    ? resolveCourseOwnerPublishUiAction({
        course,
        isOwner,
        role,
        requireCourseApproval,
        canResubmit,
      })
    : null;

  const { runWithBarrier, examPublicationPrep } = useCourseExamDraftPublicationBarrier({
    course: course ?? null,
    refetchCourse: async () => (await refetch()).data,
    blockWhenBuilderSaving: true,
    builderSavePending: examSyncBlocking,
  });

  const isActionPending =
    examPublicationPrep ||
    publishMutation.isPending ||
    submitReviewMutation.isPending ||
    resubmitMutation.isPending ||
    submitRevisionMutation.isPending ||
    resubmitRevisionMutation.isPending ||
    mutationCount > 0;

  if (!uiAction) {
    return null;
  }

  const runAction = () => {
    if (!course) return;

    const afterSuccess = async () => {
      await refetch();
      onSuccess?.();
    };

    switch (uiAction.id) {
      case 'publish_initial':
      case 'publish_approved':
        void runWithBarrier('publish', buildInitialPublishCheckpoint, () =>
          publishMutation.mutate(course.id, { onSuccess: () => void afterSuccess() }),
        );
        break;
      case 'submit_for_review':
        void runWithBarrier('publish', buildInitialPublishCheckpoint, () =>
          submitReviewMutation.mutate(course.id, { onSuccess: () => void afterSuccess() }),
        );
        break;
      case 'resubmit_for_review':
        void runWithBarrier('publish', buildInitialPublishCheckpoint, () =>
          resubmitMutation.mutate(course.id, { onSuccess: () => void afterSuccess() }),
        );
        break;
      case 'submit_revision':
        void runWithBarrier('publish', buildRevisionWorkspaceCheckpoint, () =>
          submitRevisionMutation.mutate(course.id, { onSuccess: () => void afterSuccess() }),
        );
        break;
      case 'resubmit_revision':
        void runWithBarrier('publish', buildRevisionWorkspaceCheckpoint, () =>
          resubmitRevisionMutation.mutate(course.id, { onSuccess: () => void afterSuccess() }),
        );
        break;
      default:
        break;
    }
  };

  const emphasisClass =
    uiAction.emphasis === 'success'
      ? 'border-emerald-200 bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white'
      : 'bg-primary text-primary-foreground hover:bg-primary/90';

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn('h-8 gap-1.5 px-2.5 text-xs font-semibold shadow-none', emphasisClass)}
      disabled={isActionPending || examSyncBlocking}
      onClick={runAction}
      title={
        examSyncBlocking
          ? 'Wait for exam changes to finish saving before publishing the course.'
          : undefined
      }
    >
      {isActionPending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Send className="h-3.5 w-3.5" />
      )}
      <span className="hidden min-[480px]:inline">{uiAction.label}</span>
      <span className="min-[480px]:hidden">Publish</span>
    </Button>
  );
}