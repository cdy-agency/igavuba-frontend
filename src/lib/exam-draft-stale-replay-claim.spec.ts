import 'fake-indexeddb/auto';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import { buildExamDraftScope, EXAM_DRAFT_REVISION_STANDALONE } from './exam-draft-scope';
import {
  EXAM_DRAFT_STALE_REPLAY_CLAIM_MS,
  releaseStaleReplayClaims,
} from './exam-draft-stale-replay-claim';
import { ExamDraftStorage } from './exam-draft-storage';

const scope = buildExamDraftScope({
  userId: 'user-1',
  logicalExamId: 'logical-1',
  revisionId: EXAM_DRAFT_REVISION_STANDALONE,
});

describe('releaseStaleReplayClaims', () => {
  beforeEach(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase('lms-instructor-exam-drafts');
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => resolve();
    });
  });

  it('releases in-flight claims older than the stale threshold', async () => {
    const storage = new ExamDraftStorage();
    const enqueuedAt = Date.now() - EXAM_DRAFT_STALE_REPLAY_CLAIM_MS - 5_000;
    const staleId = `exam-op-${enqueuedAt}-abc`;
    await storage.saveChange(
      {
        scope,
        physicalExamId: 'exam-1',
        baseVersion: null,
        localRevision: 1,
        updatedAt: enqueuedAt,
        data: {},
      },
      {
        id: staleId,
        scope,
        physicalExamId: 'exam-1',
        entityId: 'opt-1',
        kind: EXAM_DRAFT_KIND.optionPatch,
        payload: { isCorrect: true },
        questionIdentity: {
          kind: 'questionOption',
          sourceQuestionId: 'q-1',
          sourceOptionId: 'opt-1',
        },
        sequence: 1,
        createdAt: enqueuedAt,
        attempts: 0,
        nextAttemptAt: 0,
        status: 'pending',
      },
    );
    const claim = await storage.claimOperationForReplay(scope, staleId);
    expect(claim.ok).toBe(true);

    const released = await releaseStaleReplayClaims(storage, scope);
    expect(released).toBe(1);
    const op = (await storage.listOperations(scope))[0]!;
    expect(op.inFlightEpoch).toBeNull();
  });
});