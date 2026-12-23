import 'fake-indexeddb/auto';
import { ExamDraftStorage } from './exam-draft-storage';
import { buildExamDraftScope } from './exam-draft-scope';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import { replayExamDraftScopeFromStorage } from './exam-draft-scope-replay';

describe('exam-draft-scope-replay', () => {
  it('refuses background replay when clone identity is incomplete', async () => {
    const storage = new ExamDraftStorage();
    const scope = buildExamDraftScope({
      userId: 'user-1',
      logicalExamId: 'logical-unmounted',
      revisionId: 'ws-1',
    });
    await storage.saveChange(
      {
        scope,
        physicalExamId: 'exam-1',
        baseVersion: null,
        localRevision: 1,
        updatedAt: Date.now(),
        data: { revisionIdentityComplete: false },
      },
      {
        id: 'op-bg-1',
        scope,
        physicalExamId: 'exam-1',
        entityId: 'q-1',
        kind: EXAM_DRAFT_KIND.questionPatch,
        payload: { title: 'x' },
        sequence: 1,
        createdAt: Date.now(),
        attempts: 0,
        nextAttemptAt: 0,
        status: 'pending',
      },
    );

    const result = await replayExamDraftScopeFromStorage(storage, scope);
    expect(result.blocked.blocked).toBe('pending_sync');
    expect(result.remaining).toHaveLength(1);
  });
});