import type { UpdateQuestionPayload } from '@/types/question';

/** Draft-only marker: true type transition (never sent to API). */
export const DRAFT_QUESTION_TYPE_TRANSITION = '__draftQuestionTypeTransition';

export type QuestionPatchPayload = UpdateQuestionPayload & {
  resetOptionsForType?: boolean;
  __draftQuestionTypeTransition?: boolean;
};

export function isDraftQuestionTypeTransitionPayload(
  payload: QuestionPatchPayload,
): boolean {
  return (
    payload.resetOptionsForType === true ||
    (payload as Record<string, unknown>)[DRAFT_QUESTION_TYPE_TRANSITION] === true
  );
}

export function markDraftQuestionTypeTransition(
  payload: QuestionPatchPayload,
): QuestionPatchPayload {
  return { ...payload, [DRAFT_QUESTION_TYPE_TRANSITION]: true };
}

export function isFullQuestionMetaPatchPayload(payload: QuestionPatchPayload): boolean {
  return (
    payload.title !== undefined ||
    payload.instructions !== undefined ||
    payload.explanation !== undefined ||
    payload.points !== undefined
  );
}

export function sanitizeQuestionPatchPayloadForApi(
  payload: QuestionPatchPayload,
): QuestionPatchPayload {
  const copy = { ...payload } as Record<string, unknown>;
  delete copy[DRAFT_QUESTION_TYPE_TRANSITION];
  return copy as QuestionPatchPayload;
}

export function normalizeOperationPayloadEpoch(operation: {
  payloadEpoch?: number;
}): number {
  const epoch = operation.payloadEpoch ?? 1;
  return Number.isSafeInteger(epoch) && epoch > 0 ? epoch : 1;
}

export function isOperationReplayInFlight(operation: {
  inFlightEpoch?: number | null;
}): boolean {
  return operation.inFlightEpoch != null;
}