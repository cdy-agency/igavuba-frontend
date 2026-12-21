import type { QueryClient } from '@tanstack/react-query';
import { buildExamDraftScope, EXAM_DRAFT_REVISION_LIVE, resolveExamDraftRevisionId } from './exam-draft-scope';
import {
  examDraftPublicationCoordinator,
  type ExamDraftPublicationCheckpoint,
  type ExamDraftPublicationIntent,
  type ExamDraftPublicationResult,
} from './exam-draft-publication';
import { ExamDraftStorage } from './exam-draft-storage';
import {
  fetchCourseExamDraftTargets,
  formatCourseExamAttentionMessage,
  type CourseExamDraftTarget,
} from './exam-draft-course-exams';
import { syncExamDraftScopeFromStorage } from './exam-draft-scope-replay';
import type { Course } from '@/types/course';
import { CourseLifecycleStatus } from '@/types/course-status';
import { CourseRevisionStatus } from '@/types/course-revision';

export function resolveExamDraftRevisionIdForCourse(course: Course): string {
  return resolveExamDraftRevisionId({
    standalone: false,
    coursePublished: course.status === CourseLifecycleStatus.PUBLISHED,
    hasUnpublishedChanges: course.hasUnpublishedChanges,
    activeRevisionWorkspaceId: course.activeRevisionWorkspaceId,
  });
}

export function buildRevisionWorkspaceCheckpoint(course: Course): ExamDraftPublicationCheckpoint {
  const revisionId = resolveExamDraftRevisionIdForCourse(course);
  return {
    ok:
      Boolean(course.hasUnpublishedChanges && course.activeRevisionWorkspaceId) &&
      course.activeRevisionWorkspaceId === revisionId,
    revisionId,
    message: 'The course revision changed. Refresh and try again.',
  };
}

/** Institution admin approving an initial course review (not yet live). */
export function buildInitialReviewApproveCheckpoint(course: Course): ExamDraftPublicationCheckpoint {
  const revisionId = resolveExamDraftRevisionIdForCourse(course);
  return {
    ok:
      course.status === CourseLifecycleStatus.UNDER_REVIEW &&
      revisionId === EXAM_DRAFT_REVISION_LIVE,
    revisionId,
    message: 'This course review is no longer open for approval. Refresh and try again.',
  };
}

/** Institution admin approving a published-course revision (activates live). */
export function buildRevisionReviewApproveCheckpoint(course: Course): ExamDraftPublicationCheckpoint {
  const revisionId = resolveExamDraftRevisionIdForCourse(course);
  return {
    ok:
      Boolean(course.hasUnpublishedChanges && course.activeRevisionWorkspaceId) &&
      course.activeRevisionWorkspaceId === revisionId &&
      course.revisionStatus === CourseRevisionStatus.UNDER_REVIEW,
    revisionId,
    message: 'This revision is no longer under review. Refresh and try again.',
  };
}

export function buildInitialPublishCheckpoint(course: Course): ExamDraftPublicationCheckpoint {
  const revisionId = resolveExamDraftRevisionIdForCourse(course);
  const prePublish =
    course.status === CourseLifecycleStatus.DRAFT ||
    course.status === CourseLifecycleStatus.CHANGES_REQUESTED ||
    course.status === CourseLifecycleStatus.APPROVED ||
    course.status === CourseLifecycleStatus.UNDER_REVIEW;
  return {
    ok: prePublish && revisionId === EXAM_DRAFT_REVISION_LIVE,
    revisionId,
    message: 'This course is no longer eligible for that action. Refresh and try again.',
  };
}

async function syncUnmountedCourseExamDrafts(input: {
  storage: ExamDraftStorage;
  userId: string;
  revisionId: string;
  courseLogicalExamIds: string[];
  examLabels: CourseExamDraftTarget[];
  mountedLogicalExamIds: string[];
}): Promise<ExamDraftPublicationResult | null> {
  const mounted = new Set(input.mountedLogicalExamIds);
  const allowed = new Set(input.courseLogicalExamIds);
  const pending = await input.storage.listOperationsForUserRevision(input.userId, input.revisionId);
  const logicalIds = new Set(
    pending
      .map((operation) => operation.scope.logicalExamId)
      .filter((logicalExamId) => allowed.has(logicalExamId) && !mounted.has(logicalExamId)),
  );

  for (const logicalExamId of Array.from(logicalIds)) {
    const scope = buildExamDraftScope({
      userId: input.userId,
      logicalExamId,
      revisionId: input.revisionId,
    });
    const replay = await syncExamDraftScopeFromStorage(input.storage, scope);
    if (replay.blocked.status !== 'saved') {
      const reason =
        replay.blocked.blocked === 'conflict'
          ? 'conflict'
          : replay.blocked.blocked === 'failed'
            ? 'failed'
            : replay.blocked.blocked === 'offline'
              ? 'offline'
              : 'pending_sync';
      return {
        ok: false,
        reason,
        message:
          replay.blocked.message ??
          formatCourseExamAttentionMessage(input.examLabels, logicalExamId),
        logicalExamId,
      };
    }
  }

  const remaining = await input.storage.listOperationsForUserRevision(input.userId, input.revisionId);
  const stillPending = remaining.filter(
    (operation) =>
      allowed.has(operation.scope.logicalExamId) && !mounted.has(operation.scope.logicalExamId),
  );
  if (stillPending.length > 0) {
    const logicalExamId = stillPending[0]!.scope.logicalExamId;
    return {
      ok: false,
      reason: 'pending_sync',
      message: formatCourseExamAttentionMessage(input.examLabels, logicalExamId),
      logicalExamId,
    };
  }

  return null;
}

export async function prepareCourseExamDraftsForAction(input: {
  course: Course;
  userId: string;
  queryClient: QueryClient;
  storage: ExamDraftStorage;
  intent: ExamDraftPublicationIntent;
  verifyCheckpoint: (course: Course) => ExamDraftPublicationCheckpoint;
  refetchCourse: () => Promise<Course | undefined>;
}): Promise<ExamDraftPublicationResult> {
  const revisionId = resolveExamDraftRevisionIdForCourse(input.course);
  const examLabels = await fetchCourseExamDraftTargets(input.queryClient, input.course.id);
  const courseLogicalExamIds = examLabels.map((target) => target.logicalExamId);

  const verify = async (): Promise<ExamDraftPublicationCheckpoint> => {
    const refreshed = await input.refetchCourse();
    const next = refreshed ?? input.course;
    const checkpoint = input.verifyCheckpoint(next);
    if (!checkpoint.ok || checkpoint.revisionId !== revisionId) {
      return {
        ok: false,
        revisionId,
        message: checkpoint.message ?? 'The course changed. Refresh and try again.',
      };
    }
    return { ok: true, revisionId };
  };

  return examDraftPublicationCoordinator.prepareForPublication({
    userId: input.userId,
    courseId: input.course.id,
    revisionId,
    intent: input.intent,
    courseLogicalExamIds,
    examLabels,
    storage: input.storage,
    verifyCheckpoint: verify,
    syncUnmountedScopes: () =>
      syncUnmountedCourseExamDrafts({
        storage: input.storage,
        userId: input.userId,
        revisionId,
        courseLogicalExamIds,
        examLabels,
        mountedLogicalExamIds: examDraftPublicationCoordinator.getMountedLogicalExamIds(),
      }),
  });
}

export function assertCourseCheckpointBeforeServerMutation(
  course: Course,
  checkpointRevisionId: string,
  verify: (course: Course) => ExamDraftPublicationCheckpoint,
): { ok: true } | { ok: false; message: string } {
  const next = verify(course);
  if (!next.ok || next.revisionId !== checkpointRevisionId) {
    return {
      ok: false,
      message: next.message ?? 'The course changed before the server request. Refresh and try again.',
    };
  }
  return { ok: true };
}