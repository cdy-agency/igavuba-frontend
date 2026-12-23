import type { ExamQuestionOperationIdentity } from './exam-draft-question-identity';
import {
  remapOperationEntityId,
  type ExamQuestionIdMapping,
} from './exam-draft-question-identity';
import {
  REVISION_IDENTITY_PENDING_REASON,
  UNMAPPED_CLIENT_ID_REASON,
} from './exam-draft-replay-errors';
import type { ExamDraftReplayOutcome } from './exam-draft-replay';

export function isClientGeneratedId(entityId: string): boolean {
  return entityId.startsWith('client-q-') || entityId.startsWith('client-o-');
}

/** Client-question server ids must never be sent to option mutation APIs. */
export function isMappedQuestionServerIdMisusedAsOption(
  entityId: string,
  identity: ExamQuestionOperationIdentity | undefined,
  clientQuestionIdToServerId: Record<string, string>,
): boolean {
  if (identity?.kind !== 'questionOption') {
    return false;
  }
  return Object.values(clientQuestionIdToServerId).includes(entityId);
}

function mapClientQuestionId(
  id: string,
  ctx: ExamDraftResolveTargetContext,
): string | undefined {
  if (!id.startsWith('client-q-')) return undefined;
  return ctx.clientQuestionIdToServerId[id];
}

function mapClientOptionId(id: string, ctx: ExamDraftResolveTargetContext): string | undefined {
  if (!id.startsWith('client-o-')) return undefined;
  return ctx.clientOptionIdToServerId[id];
}

function resolveClientOptionTarget(
  entityId: string,
  identity: ExamQuestionOperationIdentity | undefined,
  ctx: ExamDraftResolveTargetContext,
): ResolveTargetResult | null {
  if (identity?.kind !== 'questionOption') {
    return null;
  }

  const candidates = [
    entityId,
    identity.clientOptionId,
    identity.sourceOptionId,
  ].filter((id): id is string => Boolean(id));

  for (const candidate of candidates) {
    if (!isClientGeneratedId(candidate)) continue;
    const mapped = mapClientOptionId(candidate, ctx);
    if (mapped) {
      return { ok: true, entityId: mapped, physicalExamId: ctx.scopePhysicalExamId };
    }
  }

  for (const candidate of candidates) {
    if (isClientGeneratedId(candidate)) {
      return { ok: false, kind: 'unmapped_client', reason: UNMAPPED_CLIENT_ID_REASON };
    }
  }

  return null;
}

export type ExamDraftTargetFailureKind =
  | 'unmapped_client'
  | 'revision_identity_pending'
  | 'clone_map_required';

export type ResolveTargetResult =
  | { ok: true; entityId: string; physicalExamId: string }
  | { ok: false; kind: ExamDraftTargetFailureKind; reason: string };

export interface ExamDraftResolveTargetContext {
  scopePhysicalExamId: string;
  revisionIdMapping: ExamQuestionIdMapping | null;
  revisionIdentityIncomplete?: boolean;
  clientQuestionIdToServerId: Record<string, string>;
  clientOptionIdToServerId: Record<string, string>;
}

function mergeClientMapping(
  mapping: ExamQuestionIdMapping | null,
  clientQuestionIdToServerId: Record<string, string>,
  clientOptionIdToServerId: Record<string, string>,
): ExamQuestionIdMapping | null {
  if (!mapping && !Object.keys(clientQuestionIdToServerId).length) {
    return null;
  }
  return {
    physicalExamId: mapping?.physicalExamId ?? '',
    bySourceQuestionId: mapping?.bySourceQuestionId ?? {},
    byClientQuestionId: {
      ...(mapping?.byClientQuestionId ?? {}),
      ...clientQuestionIdToServerId,
    },
    bySourceOptionId: mapping?.bySourceOptionId ?? {},
    byClientOptionId: {
      ...(mapping?.byClientOptionId ?? {}),
      ...clientOptionIdToServerId,
    },
  };
}

export function outcomeForTargetFailure(kind: ExamDraftTargetFailureKind): ExamDraftReplayOutcome {
  if (kind === 'unmapped_client' || kind === 'revision_identity_pending') {
    return 'defer';
  }
  return 'conflict';
}

export function resolveReplayTarget(
  entityId: string,
  identity: ExamQuestionOperationIdentity | undefined,
  operationPhysicalExamId: string,
  ctx: ExamDraftResolveTargetContext,
): ResolveTargetResult {
  const scopeExamId = ctx.scopePhysicalExamId;
  const needsCrossExamRemap = operationPhysicalExamId !== scopeExamId;

  const optionTarget = resolveClientOptionTarget(entityId, identity, ctx);
  if (optionTarget) {
    return optionTarget;
  }

  if (entityId.startsWith('client-q-')) {
    const mapped = mapClientQuestionId(entityId, ctx);
    if (mapped) return { ok: true, entityId: mapped, physicalExamId: scopeExamId };
    return { ok: false, kind: 'unmapped_client', reason: UNMAPPED_CLIENT_ID_REASON };
  }

  if (entityId.startsWith('client-o-')) {
    const mapped = mapClientOptionId(entityId, ctx);
    if (mapped) return { ok: true, entityId: mapped, physicalExamId: scopeExamId };
    return { ok: false, kind: 'unmapped_client', reason: UNMAPPED_CLIENT_ID_REASON };
  }

  if (identity?.clientOptionId) {
    const mapped = mapClientOptionId(identity.clientOptionId, ctx);
    if (mapped) return { ok: true, entityId: mapped, physicalExamId: scopeExamId };
    if (isClientGeneratedId(identity.clientOptionId)) {
      return { ok: false, kind: 'unmapped_client', reason: UNMAPPED_CLIENT_ID_REASON };
    }
  }

  if (identity?.clientQuestionId && identity.kind === 'question') {
    const mapped = mapClientQuestionId(identity.clientQuestionId, ctx);
    if (mapped) return { ok: true, entityId: mapped, physicalExamId: scopeExamId };
    if (isClientGeneratedId(identity.clientQuestionId)) {
      return { ok: false, kind: 'unmapped_client', reason: UNMAPPED_CLIENT_ID_REASON };
    }
  }

  if (ctx.revisionIdentityIncomplete && needsCrossExamRemap) {
    return {
      ok: false,
      kind: 'revision_identity_pending',
      reason: REVISION_IDENTITY_PENDING_REASON,
    };
  }

  const revisionMap = ctx.revisionIdMapping;
  const shouldUseCloneMap = Boolean(revisionMap) || needsCrossExamRemap;
  if (shouldUseCloneMap) {
    const merged = mergeClientMapping(
      revisionMap,
      ctx.clientQuestionIdToServerId,
      ctx.clientOptionIdToServerId,
    );
    if (merged) {
      const remapped = remapOperationEntityId(entityId, identity, {
        ...merged,
        physicalExamId: scopeExamId,
      });
      if (remapped.ok) return remapped;
      if (needsCrossExamRemap) {
        return { ok: false, kind: 'clone_map_required', reason: remapped.reason };
      }
    } else if (needsCrossExamRemap) {
      return {
        ok: false,
        kind: 'clone_map_required',
        reason: 'Question id mapping is not available for this draft revision',
      };
    }
  }

  return {
    ok: true,
    entityId,
    physicalExamId: scopeExamId,
  };
}