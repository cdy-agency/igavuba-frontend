import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import type { ExamDraftOperation } from './exam-draft-storage';
import type { ExamQuestionOperationIdentity } from './exam-draft-question-identity';
import type { UpdateQuestionOptionPayload } from '@/types/question';
import {
  isDraftQuestionTypeTransitionPayload,
  isFullQuestionMetaPatchPayload,
  isOperationReplayInFlight,
  type QuestionPatchPayload,
} from '@/lib/exam-draft-payload';

export type { QuestionPatchPayload };

export interface ExamDraftCoalesceContext {
  clientQuestionIdToServerId: Record<string, string>;
  clientOptionIdToServerId: Record<string, string>;
  /** Operation id currently replaying (HTTP in flight); must not be coalesced. */
  replayLeaseOperationId: string | null;
}

export function questionPatchPayloadsCoalesceCompatible(
  existing: QuestionPatchPayload,
  incoming: QuestionPatchPayload,
): boolean {
  if (isDraftQuestionTypeTransitionPayload(existing) || isDraftQuestionTypeTransitionPayload(incoming)) {
    return false;
  }
  if (
    incoming.type !== undefined &&
    existing.type !== undefined &&
    incoming.type !== existing.type
  ) {
    return false;
  }
  return true;
}

export function mergeQuestionPatchPayload(
  existing: QuestionPatchPayload,
  incoming: QuestionPatchPayload,
): QuestionPatchPayload {
  const incomingConfig = incoming.config;
  const merged: QuestionPatchPayload = { ...existing, ...incoming };
  if (incomingConfig === undefined) {
    return merged;
  }
  if (isFullQuestionMetaPatchPayload(incoming)) {
    merged.config = incomingConfig;
    return merged;
  }
  const existingConfig = existing.config;
  if (
    existingConfig &&
    typeof existingConfig === 'object' &&
    !Array.isArray(existingConfig) &&
    incomingConfig &&
    typeof incomingConfig === 'object' &&
    !Array.isArray(incomingConfig)
  ) {
    merged.config = {
      ...(existingConfig as Record<string, unknown>),
      ...(incomingConfig as Record<string, unknown>),
    };
    return merged;
  }
  merged.config = incomingConfig;
  return merged;
}

export function mergeOptionPatchPayload(
  existing: UpdateQuestionOptionPayload,
  incoming: UpdateQuestionOptionPayload,
): UpdateQuestionOptionPayload {
  return { ...existing, ...incoming };
}

export function isCoalesceablePendingOperation(operation: ExamDraftOperation): boolean {
  if (operation.status !== 'pending') return false;
  if (operation.attempts > 0) return false;
  if (isOperationReplayInFlight(operation)) return false;
  return true;
}

export function questionPatchCoalesceKey(
  entityId: string,
  identity: ExamQuestionOperationIdentity | undefined,
  clientQuestionIdToServerId: Record<string, string>,
): string {
  const clientId =
    identity?.clientQuestionId ?? (entityId.startsWith('client-q-') ? entityId : undefined);
  if (clientId) {
    const serverId = clientQuestionIdToServerId[clientId];
    return serverId ? `question:server:${serverId}` : `question:client:${clientId}`;
  }
  const mapped = clientQuestionIdToServerId[entityId];
  if (mapped) return `question:server:${mapped}`;
  return `question:server:${entityId}`;
}

export function optionPatchCoalesceKey(
  entityId: string,
  identity: ExamQuestionOperationIdentity | undefined,
  clientOptionIdToServerId: Record<string, string>,
): string {
  const clientId =
    identity?.clientOptionId ?? (entityId.startsWith('client-o-') ? entityId : undefined);
  if (clientId) {
    const serverId = clientOptionIdToServerId[clientId];
    return serverId ? `option:server:${serverId}` : `option:client:${clientId}`;
  }
  const mapped = clientOptionIdToServerId[entityId];
  if (mapped) return `option:server:${mapped}`;
  return `option:server:${entityId}`;
}

function operationQuestionKey(
  operation: ExamDraftOperation,
  clientQuestionIdToServerId: Record<string, string>,
): string | null {
  if (
    operation.kind !== EXAM_DRAFT_KIND.questionPatch &&
    operation.kind !== EXAM_DRAFT_KIND.questionCreate &&
    operation.kind !== EXAM_DRAFT_KIND.questionDelete
  ) {
    if (operation.kind === EXAM_DRAFT_KIND.sectionManage) {
      const payload = operation.payload as { questionId?: string };
      if (!payload.questionId) return null;
      return questionPatchCoalesceKey(
        payload.questionId,
        { kind: 'question', sourceQuestionId: payload.questionId },
        clientQuestionIdToServerId,
      );
    }
    return null;
  }
  return questionPatchCoalesceKey(
    operation.entityId,
    operation.questionIdentity,
    clientQuestionIdToServerId,
  );
}

function isQuestionScopedBlocker(
  operation: ExamDraftOperation,
  questionKey: string,
  clientQuestionIdToServerId: Record<string, string>,
): boolean {
  const opKey = operationQuestionKey(operation, clientQuestionIdToServerId);
  if (opKey !== questionKey) return false;

  switch (operation.kind) {
    case EXAM_DRAFT_KIND.questionDelete:
    case EXAM_DRAFT_KIND.questionCreate:
    case EXAM_DRAFT_KIND.questionReorder:
      return true;
    case EXAM_DRAFT_KIND.questionPatch:
      return isDraftQuestionTypeTransitionPayload(operation.payload as QuestionPatchPayload);
    case EXAM_DRAFT_KIND.sectionManage:
      return true;
    default:
      return false;
  }
}

function hasQuestionScopedBlockerAfterIndex(
  pending: ExamDraftOperation[],
  fromIndexExclusive: number,
  questionKey: string,
  clientQuestionIdToServerId: Record<string, string>,
): boolean {
  for (let index = fromIndexExclusive + 1; index < pending.length; index += 1) {
    if (isQuestionScopedBlocker(pending[index]!, questionKey, clientQuestionIdToServerId)) {
      return true;
    }
  }
  return false;
}

function isOptionScopedBlocker(
  operation: ExamDraftOperation,
  optionKey: string,
  parentQuestionKey: string,
  clientQuestionIdToServerId: Record<string, string>,
  clientOptionIdToServerId: Record<string, string>,
): boolean {
  if (operation.kind === EXAM_DRAFT_KIND.optionDelete || operation.kind === EXAM_DRAFT_KIND.optionCreate) {
    const key = optionPatchCoalesceKey(
      operation.entityId,
      operation.questionIdentity,
      clientOptionIdToServerId,
    );
    return key === optionKey;
  }
  if (operation.kind === EXAM_DRAFT_KIND.questionDelete) {
    const questionKey = questionPatchCoalesceKey(
      operation.entityId,
      operation.questionIdentity,
      clientQuestionIdToServerId,
    );
    return questionKey === parentQuestionKey;
  }
  return false;
}

function hasOptionScopedBlockerAfterIndex(
  pending: ExamDraftOperation[],
  fromIndexExclusive: number,
  optionKey: string,
  parentQuestionKey: string,
  clientQuestionIdToServerId: Record<string, string>,
  clientOptionIdToServerId: Record<string, string>,
): boolean {
  for (let index = fromIndexExclusive + 1; index < pending.length; index += 1) {
    if (
      isOptionScopedBlocker(
        pending[index]!,
        optionKey,
        parentQuestionKey,
        clientQuestionIdToServerId,
        clientOptionIdToServerId,
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * When non-null, merge `incoming` into the returned operation instead of enqueueing a new row.
 */
export function findQuestionPatchCoalesceTarget(
  pending: ExamDraftOperation[],
  incoming: Pick<ExamDraftOperation, 'kind' | 'entityId' | 'payload' | 'questionIdentity'>,
  context: ExamDraftCoalesceContext,
): ExamDraftOperation | null {
  if (incoming.kind !== EXAM_DRAFT_KIND.questionPatch) return null;
  const incomingPayload = incoming.payload as QuestionPatchPayload;
  if (isDraftQuestionTypeTransitionPayload(incomingPayload)) return null;

  const questionKey = questionPatchCoalesceKey(
    incoming.entityId,
    incoming.questionIdentity,
    context.clientQuestionIdToServerId,
  );

  for (let index = pending.length - 1; index >= 0; index -= 1) {
    const candidate = pending[index]!;
    if (candidate.kind !== EXAM_DRAFT_KIND.questionPatch) continue;
    if (questionPatchCoalesceKey(
      candidate.entityId,
      candidate.questionIdentity,
      context.clientQuestionIdToServerId,
    ) !== questionKey) {
      continue;
    }
    if (!isCoalesceablePendingOperation(candidate)) continue;
    if (context.replayLeaseOperationId && candidate.id === context.replayLeaseOperationId) {
      continue;
    }
    const candidatePayload = candidate.payload as QuestionPatchPayload;
    if (isDraftQuestionTypeTransitionPayload(candidatePayload)) continue;
    if (!questionPatchPayloadsCoalesceCompatible(candidatePayload, incomingPayload)) continue;
    if (hasQuestionScopedBlockerAfterIndex(pending, index, questionKey, context.clientQuestionIdToServerId)) {
      return null;
    }
    return candidate;
  }
  return null;
}

export function findOptionPatchCoalesceTarget(
  pending: ExamDraftOperation[],
  incoming: Pick<ExamDraftOperation, 'kind' | 'entityId' | 'payload' | 'questionIdentity'>,
  context: ExamDraftCoalesceContext,
): ExamDraftOperation | null {
  if (incoming.kind !== EXAM_DRAFT_KIND.optionPatch) return null;

  const optionKey = optionPatchCoalesceKey(
    incoming.entityId,
    incoming.questionIdentity,
    context.clientOptionIdToServerId,
  );
  const parentQuestionId = incoming.questionIdentity?.sourceQuestionId ?? '';
  const parentQuestionKey = questionPatchCoalesceKey(
    parentQuestionId,
    incoming.questionIdentity
      ? {
          ...incoming.questionIdentity,
          kind: 'question',
          clientOptionId: undefined,
          sourceOptionId: undefined,
        }
      : undefined,
    context.clientQuestionIdToServerId,
  );

  for (let index = pending.length - 1; index >= 0; index -= 1) {
    const candidate = pending[index]!;
    if (candidate.kind !== EXAM_DRAFT_KIND.optionPatch) continue;
    if (optionPatchCoalesceKey(
      candidate.entityId,
      candidate.questionIdentity,
      context.clientOptionIdToServerId,
    ) !== optionKey) {
      continue;
    }
    if (!isCoalesceablePendingOperation(candidate)) continue;
    if (context.replayLeaseOperationId && candidate.id === context.replayLeaseOperationId) {
      continue;
    }
    if (
      hasOptionScopedBlockerAfterIndex(
        pending,
        index,
        optionKey,
        parentQuestionKey,
        context.clientQuestionIdToServerId,
        context.clientOptionIdToServerId,
      )
    ) {
      return null;
    }
    return candidate;
  }
  return null;
}

export function coalesceIncomingExamDraftOperation(
  pending: ExamDraftOperation[],
  incoming: Pick<
    ExamDraftOperation,
    'kind' | 'entityId' | 'payload' | 'questionIdentity'
  >,
  context: ExamDraftCoalesceContext,
): { target: ExamDraftOperation; mergedPayload: unknown } | null {
  const questionTarget = findQuestionPatchCoalesceTarget(pending, incoming, context);
  if (questionTarget) {
    const existing = questionTarget.payload as QuestionPatchPayload;
    const nextIncoming = incoming.payload as QuestionPatchPayload;
    if (!questionPatchPayloadsCoalesceCompatible(existing, nextIncoming)) {
      return null;
    }
    return {
      target: questionTarget,
      mergedPayload: mergeQuestionPatchPayload(existing, nextIncoming),
    };
  }

  const optionTarget = findOptionPatchCoalesceTarget(pending, incoming, context);
  if (optionTarget) {
    return {
      target: optionTarget,
      mergedPayload: mergeOptionPatchPayload(
        optionTarget.payload as UpdateQuestionOptionPayload,
        incoming.payload as UpdateQuestionOptionPayload,
      ),
    };
  }

  return null;
}