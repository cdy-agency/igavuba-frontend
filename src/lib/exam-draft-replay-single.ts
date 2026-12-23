import type { ExamDraftOperation, ExamDraftScope, ExamDraftStorage } from './exam-draft-storage';
import type { ExamDraftSnapshotData } from './exam-draft-snapshot-data';
import { replayExamDraftOperation } from './exam-draft-replay';
import type { QuestionPatchPayload } from './exam-draft-payload';

export type ClaimedReplayAttempt = {
  operation: ExamDraftOperation;
  claimedPayload: unknown;
  claimedEpoch: number;
};

export async function claimAndReplayExamDraftOperation(
  storage: ExamDraftStorage,
  scope: ExamDraftScope,
  physicalExamId: string,
  operationId: string,
  snapshotData: ExamDraftSnapshotData,
): Promise<
  | { ok: false; reason: 'claim_failed'; claimReason: string }
  | {
      ok: true;
      claim: ClaimedReplayAttempt;
      replay: Awaited<ReturnType<typeof replayExamDraftOperation>>;
    }
> {
  const claim = await storage.claimOperationForReplay(scope, operationId);
  if (!claim.ok) {
    return { ok: false, reason: 'claim_failed', claimReason: claim.reason };
  }

  const replay = await replayExamDraftOperation(
    { ...claim.operation, payload: claim.claimedPayload },
    {
      scopePhysicalExamId: physicalExamId,
      revisionIdMapping: snapshotData.revisionIdMapping ?? null,
      revisionIdentityIncomplete: snapshotData.revisionIdentityComplete === false,
      clientQuestionIdToServerId: snapshotData.clientQuestionIdToServerId ?? {},
      clientOptionIdToServerId: snapshotData.clientOptionIdToServerId ?? {},
    },
  );

  return {
    ok: true,
    claim: {
      operation: claim.operation,
      claimedPayload: claim.claimedPayload,
      claimedEpoch: claim.claimedEpoch,
    },
    replay,
  };
}

export function sentQuestionPatchPayload(payload: unknown): QuestionPatchPayload {
  return payload as QuestionPatchPayload;
}