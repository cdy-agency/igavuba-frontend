import type { ExamDraftOperation, ExamDraftScope, ExamDraftStorage } from './exam-draft-storage';
import { parseExamDraftSnapshotData } from './exam-draft-snapshot-data';
import { claimAndReplayExamDraftOperation } from './exam-draft-replay-single';
import {
  classifyRemainingOperations,
  syncExamDraftScopeForPublication,
} from './exam-draft-publication';
import {
  MAX_EXAM_DRAFT_REPLAY_ATTEMPTS,
  MAX_EXAM_DRAFT_REPLAY_PASSES,
  nextOperationAfterReplayOutcome,
} from './exam-draft-operation-sync';
import {
  PHYSICAL_EXAM_MISMATCH_ERROR,
  reconcileOperationBeforeReplay,
} from './exam-draft-replay-errors';

export type ExamDraftScopeReplayResult = {
  remaining: ExamDraftOperation[];
  blocked: ReturnType<typeof classifyRemainingOperations>;
  physicalExamId: string | null;
};

/**
 * Replays pending operations for a draft scope using durable snapshot data in IndexedDB.
 * Does not mount React editors — reuses the same replay service as the instructor hook.
 */
export async function replayExamDraftScopeFromStorage(
  storage: ExamDraftStorage,
  scope: ExamDraftScope,
): Promise<ExamDraftScopeReplayResult> {
  const draft = await storage.readDraft(scope);
  const physicalExamId = draft?.physicalExamId?.trim() ?? '';
  const operations = await storage.listOperations(scope);

  if (!operations.length) {
    return {
      remaining: [],
      blocked: classifyRemainingOperations([], false, false, false, false),
      physicalExamId: physicalExamId || null,
    };
  }

  if (!physicalExamId) {
    return {
      remaining: operations,
      blocked: {
        status: 'failed',
        blocked: 'pending_sync',
        message: 'Exam draft is missing server exam identity.',
      },
      physicalExamId: null,
    };
  }

  const snapshotData = parseExamDraftSnapshotData(draft?.data);
  if (snapshotData.revisionIdentityComplete === false) {
    return {
      remaining: operations,
      blocked: {
        status: 'saving',
        blocked: 'pending_sync',
        message:
          'Open this exam lesson once so clone mappings can load before syncing in the background.',
      },
      physicalExamId,
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      remaining: operations,
      blocked: classifyRemainingOperations(operations, true, false, false, false),
      physicalExamId,
    };
  }

  let data = { ...snapshotData };

  let continuePasses = true;
  for (let pass = 0; pass < MAX_EXAM_DRAFT_REPLAY_PASSES && continuePasses; pass += 1) {
    continuePasses = false;
    const pending = await storage.listOperations(scope);

    for (const rawOperation of pending) {
      if (
        rawOperation.status === 'conflict' &&
        rawOperation.error?.includes(PHYSICAL_EXAM_MISMATCH_ERROR)
      ) {
        continue;
      }

      let operation = reconcileOperationBeforeReplay(rawOperation);
      if (operation !== rawOperation) {
        await storage.updateOperation(operation);
        continuePasses = true;
      }

      if (operation.status === 'conflict') {
        continue;
      }
      if (operation.nextAttemptAt > Date.now()) {
        continue;
      }
      if (operation.physicalExamId !== physicalExamId) {
        await storage.updateOperation({
          ...operation,
          status: 'conflict',
          error: PHYSICAL_EXAM_MISMATCH_ERROR,
        });
        continue;
      }

      const claimedReplay = await claimAndReplayExamDraftOperation(
        storage,
        scope,
        physicalExamId,
        operation.id,
        data,
      );
      if (!claimedReplay.ok) {
        if (claimedReplay.claimReason === 'in_flight') {
          continuePasses = true;
        }
        continue;
      }
      const { claim, replay: result } = claimedReplay;
      const claimedEpoch = claim.claimedEpoch;

      const persistence = nextOperationAfterReplayOutcome(claim.operation, result.outcome, {
        maxAttempts: MAX_EXAM_DRAFT_REPLAY_ATTEMPTS,
        integrityConflict: result.integrityConflict,
        failedMessage: result.failedMessage,
        transportError: result.transportError,
      });

      if (persistence.type === 'ack') {
        const ackCommitted = await storage.acknowledgeOperationIfClaimMatches(
          scope,
          operation.id,
          claimedEpoch,
        );
        if (ackCommitted !== 'deleted') {
          continuePasses = true;
          continue;
        }
        continuePasses = true;
        if (result.createIds?.clientQuestionId && result.createIds.questionId) {
          data = {
            ...data,
            clientQuestionIdToServerId: {
              ...(data.clientQuestionIdToServerId ?? {}),
              [result.createIds.clientQuestionId]: result.createIds.questionId,
            },
          };
        }
        if (result.createIds?.clientOptionId && result.createIds.optionId) {
          data = {
            ...data,
            clientOptionIdToServerId: {
              ...(data.clientOptionIdToServerId ?? {}),
              [result.createIds.clientOptionId]: result.createIds.optionId,
            },
          };
        }
        await storage.patchDraftSnapshot(scope, { physicalExamId, data });
        continue;
      }

      await storage.releaseOperationReplayClaim(scope, operation.id, claimedEpoch);

      if (persistence.type === 'defer') {
        await storage.updateOperation(persistence.operation);
        continuePasses = true;
        continue;
      }

      await storage.updateOperation(persistence.operation);
      if (persistence.type === 'retry') {
        continuePasses = true;
      }
    }
  }

  const remaining = await storage.listOperations(scope);
  return {
    remaining,
    blocked: classifyRemainingOperations(
      remaining,
      typeof navigator !== 'undefined' && !navigator.onLine,
      false,
      false,
      false,
    ),
    physicalExamId,
  };
}

export async function syncExamDraftScopeFromStorage(
  storage: ExamDraftStorage,
  scope: ExamDraftScope,
): Promise<ExamDraftScopeReplayResult> {
  const draft = await storage.readDraft(scope);
  const physicalExamId = draft?.physicalExamId ?? '';
  const started = Date.now();
  const MAX_ROUNDS = 25;
  let last: ExamDraftScopeReplayResult = {
    remaining: await storage.listOperations(scope),
    blocked: classifyRemainingOperations([], false, false, false, false),
    physicalExamId: physicalExamId || null,
  };

  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    if (Date.now() - started > 30_000) {
      break;
    }
    last = await replayExamDraftScopeFromStorage(storage, scope);
    if (last.blocked.status === 'saved') {
      return last;
    }
    if (
      last.blocked.blocked === 'conflict' ||
      last.blocked.blocked === 'failed' ||
      last.blocked.blocked === 'offline'
    ) {
      return last;
    }
    await new Promise((resolve) => setTimeout(resolve, 40));
  }

  const remaining = await storage.listOperations(scope);
  return {
    remaining,
    blocked: classifyRemainingOperations(
      remaining,
      typeof navigator !== 'undefined' && !navigator.onLine,
      false,
      false,
      false,
    ),
    physicalExamId: physicalExamId || null,
  };
}

export async function waitForMountedScopePublicationSync(input: Parameters<
  typeof syncExamDraftScopeForPublication
>[0]): Promise<ReturnType<typeof syncExamDraftScopeForPublication>> {
  return syncExamDraftScopeForPublication(input);
}