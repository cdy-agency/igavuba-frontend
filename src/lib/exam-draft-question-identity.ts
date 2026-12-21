/**
 * Contract for replaying pending question operations after a physical exam clone.
 * Phase 2 replay must follow these rules; storage only records identity metadata.
 *
 * ## Rules
 * 1. Never replay a question mutation against a different question based on `order` alone.
 * 2. Prefer `clientQuestionId` (builder-local stable id) mapped through `ExamQuestionIdMapping.byClientQuestionId`.
 * 3. Else map `sourceQuestionId` through `bySourceQuestionId` when the server documents a clone map.
 * 4. If no reliable target id exists, set operation `status: 'conflict'` and do not call the API.
 *
 * Backend verification (no `clientQuestionId` on clone today): see
 * `docs/exam-draft-question-remap-dependencies.md`.
 */

export type ExamQuestionEntityKind = 'question' | 'questionOption' | 'examSection';

/** Stable identity captured when the operation is enqueued (Phase 2+). */
export interface ExamQuestionOperationIdentity {
  kind: ExamQuestionEntityKind;
  /** Server question id at enqueue time (physical row). */
  sourceQuestionId: string;
  /** Immutable client id from the builder when available. */
  clientQuestionId?: string;
  /** Diagnostic only — never used as the sole remap key. */
  order?: number;
  sourceOptionId?: string;
  clientOptionId?: string;
}

export interface ExamQuestionIdMapping {
  /** Physical exam id operations must target after a revision transition. */
  physicalExamId: string;
  bySourceQuestionId: Record<string, string>;
  byClientQuestionId: Record<string, string>;
  bySourceOptionId?: Record<string, string>;
  byClientOptionId?: Record<string, string>;
}

export type RemapOperationEntityResult =
  | { ok: true; entityId: string; physicalExamId: string }
  | { ok: false; reason: string };

/**
 * Resolves the API entity id for a pending operation. Returns conflict when mapping
 * is missing or ambiguous — never falls back to order-only matching.
 */
export function remapOperationEntityId(
  entityId: string,
  identity: ExamQuestionOperationIdentity | undefined,
  mapping: ExamQuestionIdMapping | null,
): RemapOperationEntityResult {
  if (!mapping) {
    return {
      ok: false,
      reason: 'Question id mapping is not available for this draft revision',
    };
  }

  if (identity?.clientQuestionId && mapping.byClientQuestionId[identity.clientQuestionId]) {
    if (identity.kind === 'questionOption' && identity.sourceOptionId) {
      const optionTarget =
        identity.clientOptionId && mapping.byClientOptionId?.[identity.clientOptionId]
          ? mapping.byClientOptionId[identity.clientOptionId]
          : mapping.bySourceOptionId?.[identity.sourceOptionId];
      if (!optionTarget) {
        return { ok: false, reason: 'Option mapping missing after exam clone' };
      }
      return { ok: true, entityId: optionTarget, physicalExamId: mapping.physicalExamId };
    }
    return {
      ok: true,
      entityId: mapping.byClientQuestionId[identity.clientQuestionId],
      physicalExamId: mapping.physicalExamId,
    };
  }

  if (identity?.sourceQuestionId && mapping.bySourceQuestionId[identity.sourceQuestionId]) {
    if (identity.kind === 'questionOption' && identity.sourceOptionId) {
      const optionTarget = mapping.bySourceOptionId?.[identity.sourceOptionId];
      if (!optionTarget) {
        return { ok: false, reason: 'Option mapping missing after exam clone' };
      }
      return { ok: true, entityId: optionTarget, physicalExamId: mapping.physicalExamId };
    }
    return {
      ok: true,
      entityId: mapping.bySourceQuestionId[identity.sourceQuestionId],
      physicalExamId: mapping.physicalExamId,
    };
  }

  if (entityId && mapping.bySourceQuestionId[entityId]) {
    return {
      ok: true,
      entityId: mapping.bySourceQuestionId[entityId],
      physicalExamId: mapping.physicalExamId,
    };
  }

  return {
    ok: false,
    reason:
      'Cannot map question operation to cloned exam without clientQuestionId or sourceQuestionId map',
  };
}

/** Reject order-only remap (explicit guard for replay worker). */
export function remapByOrderOnly(): RemapOperationEntityResult {
  return {
    ok: false,
    reason: 'Order-only question remap is not allowed',
  };
}