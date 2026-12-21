import 'fake-indexeddb/auto';
import { ExamDraftStorage } from './exam-draft-storage';
import { buildExamDraftScope, EXAM_DRAFT_REVISION_STANDALONE } from './exam-draft-scope';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import * as examApi from '@/api/exam.api';
import { replayExamDraftOperation } from './exam-draft-replay';

jest.mock('@/api/exam.api');

const scope = buildExamDraftScope({
  userId: 'u1',
  logicalExamId: 'logical-1',
  revisionId: EXAM_DRAFT_REVISION_STANDALONE,
});

describe('exam draft save status guarantees', () => {
  it('persists to IndexedDB before a successful API ack removes the operation', async () => {
    const storage = new ExamDraftStorage();
    let apiCalled = false;

    jest.spyOn(examApi, 'updateExamQuestion').mockImplementation(async () => {
      apiCalled = true;
      const pending = await storage.listOperations(scope);
      expect(pending).toHaveLength(1);
      return { success: true, message: '', data: {} as never };
    });

    await storage.saveChange(
      {
        scope,
        physicalExamId: 'exam-1',
        baseVersion: null,
        localRevision: 1,
        updatedAt: Date.now(),
        data: {},
      },
      {
        id: 'op-1',
        scope,
        physicalExamId: 'exam-1',
        entityId: 'q1',
        kind: EXAM_DRAFT_KIND.questionPatch,
        payload: { title: 'X' },
        questionIdentity: { kind: 'question', sourceQuestionId: 'q1' },
        sequence: 1,
        createdAt: Date.now(),
        attempts: 0,
        nextAttemptAt: 0,
        status: 'pending',
      },
    );

    const op = (await storage.listOperations(scope))[0]!;
    const result = await replayExamDraftOperation(op, {
      scopePhysicalExamId: 'exam-1',
      revisionIdMapping: null,
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });

    expect(apiCalled).toBe(true);
    expect(result.outcome).toBe('acked');
    await storage.acknowledgeOperation(scope, op.id);
    expect(await storage.listOperations(scope)).toHaveLength(0);
  });
});