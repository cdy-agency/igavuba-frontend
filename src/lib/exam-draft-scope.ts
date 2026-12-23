/** IndexedDB draft scope uses stable logical identity + revision workspace — not physical exam id. */

export const EXAM_DRAFT_REVISION_STANDALONE = 'standalone' as const;
export const EXAM_DRAFT_REVISION_LIVE = 'live' as const;

export type ExamDraftStandaloneRevisionId = typeof EXAM_DRAFT_REVISION_STANDALONE;
export type ExamDraftLiveRevisionId = typeof EXAM_DRAFT_REVISION_LIVE;
/** Course draft workspace id from `activeRevisionWorkspaceId`, or sentinel values above. */
export type ExamDraftRevisionId =
  | ExamDraftStandaloneRevisionId
  | ExamDraftLiveRevisionId
  | string;

export interface ExamDraftScope {
  userId: string;
  logicalExamId: string;
  revisionId: ExamDraftRevisionId;
}

/** @deprecated v1 persisted shape; normalized on read — never discarded. */
export interface LegacyExamDraftScopeV1 {
  userId: string;
  examId: string;
  revisionId: string;
}

export function resolveLogicalExamId(exam: {
  id: string;
  logicalExamId?: string | null;
}): string {
  return exam.logicalExamId ?? exam.id;
}

export function buildExamDraftScope(input: {
  userId: string;
  logicalExamId: string;
  revisionId: ExamDraftRevisionId;
}): ExamDraftScope {
  const { userId, logicalExamId, revisionId } = input;
  if (!userId?.trim() || !logicalExamId?.trim() || !revisionId?.trim()) {
    throw new Error('userId, logicalExamId, and revisionId are required for exam draft scope');
  }
  return { userId, logicalExamId, revisionId };
}

/**
 * Resolves which revision bucket local drafts belong to.
 *
 * Course builder (`standalone: false`):
 * - Active published-course draft revision → `activeRevisionWorkspaceId`
 * - Otherwise → `live` (includes never-published DRAFT courses — modules use live workspace)
 *
 * Dashboard exam editor (`standalone: true`) → `standalone`
 *
 * `start-revision` only applies to **published** courses; never-published courses never get a workspace id unless that changes server-side.
 */
export function resolveExamDraftRevisionId(input: {
  /** Dashboard / non–course-builder exam editor. */
  standalone: boolean;
  coursePublished?: boolean;
  hasUnpublishedChanges?: boolean;
  activeRevisionWorkspaceId?: string | null;
}): ExamDraftRevisionId {
  if (input.standalone) {
    return EXAM_DRAFT_REVISION_STANDALONE;
  }
  if (input.hasUnpublishedChanges && input.activeRevisionWorkspaceId) {
    return input.activeRevisionWorkspaceId;
  }
  return EXAM_DRAFT_REVISION_LIVE;
}

export function isLegacyExamDraftScope(
  scope: ExamDraftScope | LegacyExamDraftScopeV1,
): scope is LegacyExamDraftScopeV1 {
  return 'examId' in scope && !('logicalExamId' in scope);
}

/** Normalize v1 scope; v1 keys used physical exam id as the middle tuple element (still valid as logical id). */
export function normalizeExamDraftScope(
  scope: ExamDraftScope | LegacyExamDraftScopeV1,
): ExamDraftScope {
  if (isLegacyExamDraftScope(scope)) {
    return {
      userId: scope.userId,
      logicalExamId: scope.examId,
      revisionId: scope.revisionId,
    };
  }
  return scope;
}

export function examDraftScopeKey(scope: ExamDraftScope | LegacyExamDraftScopeV1): string {
  const normalized = normalizeExamDraftScope(scope);
  return JSON.stringify([
    normalized.userId,
    normalized.logicalExamId,
    normalized.revisionId,
  ]);
}