import type { ExamDraftOperation, ExamDraftScope, ExamDraftStorage } from './exam-draft-storage';

/** Release replay claims left behind by interrupted HTTP or crashed tabs. */
export const EXAM_DRAFT_STALE_REPLAY_CLAIM_MS = 90_000;

export function examDraftOperationEnqueueTimestamp(operation: ExamDraftOperation): number {
  const match = /^exam-op-(\d+)-/.exec(operation.id);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return operation.createdAt;
}

export async function releaseStaleReplayClaims(
  storage: ExamDraftStorage,
  scope: ExamDraftScope,
  now = Date.now(),
  staleMs = EXAM_DRAFT_STALE_REPLAY_CLAIM_MS,
): Promise<number> {
  const operations = await storage.listOperations(scope);
  let released = 0;
  for (const operation of operations) {
    if (operation.inFlightEpoch == null) continue;
    const age = now - examDraftOperationEnqueueTimestamp(operation);
    if (age < staleMs) continue;
    await storage.releaseOperationReplayClaim(scope, operation.id, operation.inFlightEpoch);
    released += 1;
  }
  return released;
}