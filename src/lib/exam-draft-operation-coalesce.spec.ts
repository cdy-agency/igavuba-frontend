import 'fake-indexeddb/auto';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import { EXAM_DRAFT_REVISION_LIVE, buildExamDraftScope } from './exam-draft-scope';
import { ExamDraftStorage, type ExamDraftOperation} from './exam-draft-storage';
import {
  coalesceIncomingExamDraftOperation,
  mergeQuestionPatchPayload,
  type ExamDraftCoalesceContext,
} from './exam-draft-operation-coalesce';
import { replayExamDraftOperation } from './exam-draft-replay';
import * as examApi from '@/api/exam.api';
import { QuestionType } from '@/types/question';
import { markDraftQuestionTypeTransition } from './exam-draft-payload';
import { productionHandleSaveMetaPatch } from './exam-draft-test-payloads';

jest.mock('@/api/exam.api');

const scope = buildExamDraftScope({
  userId: 'user-1',
  logicalExamId: 'logical-1',
  revisionId: EXAM_DRAFT_REVISION_LIVE,
});

const emptyContext = (): ExamDraftCoalesceContext => ({
  clientQuestionIdToServerId: {},
  clientOptionIdToServerId: {},
  replayLeaseOperationId: null,
});

function op(
  overrides: Partial<ExamDraftOperation> & Pick<ExamDraftOperation, 'entityId' | 'kind' | 'payload'>,
): ExamDraftOperation {
  return {
    id: overrides.id ?? `op-${Math.random()}`,
    scope,
    physicalExamId: 'exam-1',
    sequence: overrides.sequence ?? 1,
    createdAt: overrides.createdAt ?? 1,
    attempts: overrides.attempts ?? 0,
    nextAttemptAt: 0,
    status: 'pending',
    questionIdentity: overrides.questionIdentity,
    ...overrides,
  };
}

describe('exam draft operation coalesce', () => {
  it('merges question patch fields with newest winning per field', () => {
    expect(
      mergeQuestionPatchPayload(
        { title: 'A', points: 1 },
        { title: 'B', instructions: 'Help' },
      ),
    ).toEqual({ title: 'B', points: 1, instructions: 'Help' });
  });

  it('coalesces rapid title edits into one pending operation', () => {
    const pending = [
      op({
        id: 'patch-1',
        kind: EXAM_DRAFT_KIND.questionPatch,
        entityId: 'client-q-1',
        sequence: 2,
        payload: { title: 'A' },
        questionIdentity: {
          kind: 'question',
          sourceQuestionId: 'client-q-1',
          clientQuestionId: 'client-q-1',
        },
      }),
    ];
    const incoming = op({
      kind: EXAM_DRAFT_KIND.questionPatch,
      entityId: 'client-q-1',
      sequence: 3,
      payload: { title: 'C' },
      questionIdentity: {
        kind: 'question',
        sourceQuestionId: 'client-q-1',
        clientQuestionId: 'client-q-1',
      },
    });
    const result = coalesceIncomingExamDraftOperation(pending, incoming, emptyContext());
    expect(result?.target.id).toBe('patch-1');
    expect(result?.mergedPayload).toEqual({ title: 'C' });
  });

  it('merges title then instructions for the same question', () => {
    const pending = [
      op({
        id: 'patch-1',
        kind: EXAM_DRAFT_KIND.questionPatch,
        entityId: 'q-1',
        payload: { title: 'Title' },
        questionIdentity: { kind: 'question', sourceQuestionId: 'q-1' },
      }),
    ];
    const incoming = op({
      kind: EXAM_DRAFT_KIND.questionPatch,
      entityId: 'q-1',
      payload: { instructions: 'Read carefully' },
    });
    const result = coalesceIncomingExamDraftOperation(pending, incoming, emptyContext());
    expect(result?.mergedPayload).toEqual({
      title: 'Title',
      instructions: 'Read carefully',
    });
  });

  it('does not coalesce type-changing patches', () => {
    const pending = [
      op({
        id: 'patch-1',
        kind: EXAM_DRAFT_KIND.questionPatch,
        entityId: 'q-1',
        payload: productionHandleSaveMetaPatch({ title: 'T' }),
      }),
    ];
    const incoming = op({
      kind: EXAM_DRAFT_KIND.questionPatch,
      entityId: 'q-1',
      payload: markDraftQuestionTypeTransition({
        type: QuestionType.MULTIPLE_CHOICE,
        resetOptionsForType: true,
        config: {},
      }),
    });
    expect(coalesceIncomingExamDraftOperation(pending, incoming, emptyContext())).toBeNull();
  });

  it('does not coalesce into an operation that already started replay (attempts > 0)', () => {
    const pending = [
      op({
        id: 'patch-1',
        kind: EXAM_DRAFT_KIND.questionPatch,
        entityId: 'q-1',
        attempts: 1,
        payload: { title: 'Old' },
      }),
    ];
    const incoming = op({
      kind: EXAM_DRAFT_KIND.questionPatch,
      entityId: 'q-1',
      payload: { title: 'New' },
    });
    expect(coalesceIncomingExamDraftOperation(pending, incoming, emptyContext())).toBeNull();
  });

  it('does not coalesce while the target operation is in replay flight', () => {
    const pending = [
      op({
        id: 'patch-1',
        kind: EXAM_DRAFT_KIND.questionPatch,
        entityId: 'q-1',
        payload: { title: 'In flight' },
        inFlightEpoch: 1,
        payloadEpoch: 1,
      }),
    ];
    const incoming = op({
      kind: EXAM_DRAFT_KIND.questionPatch,
      entityId: 'q-1',
      payload: { title: 'Newer' },
    });
    expect(coalesceIncomingExamDraftOperation(pending, incoming, emptyContext())).toBeNull();
  });

  it('keeps question create and patch separate', () => {
    const pending = [
      op({
        id: 'create-1',
        kind: EXAM_DRAFT_KIND.questionCreate,
        entityId: 'client-q-1',
        payload: { title: 'New', clientQuestionId: 'client-q-1' },
      }),
    ];
    const incoming = op({
      kind: EXAM_DRAFT_KIND.questionPatch,
      entityId: 'client-q-1',
      payload: { title: 'Typed' },
      questionIdentity: {
        kind: 'question',
        sourceQuestionId: 'client-q-1',
        clientQuestionId: 'client-q-1',
      },
    });
    expect(coalesceIncomingExamDraftOperation(pending, incoming, emptyContext())).toBeNull();
  });

  it('coalesces option patches for the same option only', () => {
    const pending = [
      op({
        id: 'opt-patch-1',
        kind: EXAM_DRAFT_KIND.optionPatch,
        entityId: 'client-o-1',
        payload: { text: 'A' },
        questionIdentity: {
          kind: 'questionOption',
          sourceQuestionId: 'client-q-1',
          clientOptionId: 'client-o-1',
        },
      }),
    ];
    const incoming = op({
      kind: EXAM_DRAFT_KIND.optionPatch,
      entityId: 'client-o-1',
      payload: { isCorrect: true },
    });
    const result = coalesceIncomingExamDraftOperation(pending, incoming, emptyContext());
    expect(result?.target.id).toBe('opt-patch-1');
    expect(result?.mergedPayload).toEqual({ text: 'A', isCorrect: true });
  });

  it('does not coalesce patches across different questions', () => {
    const pending = [
      op({
        id: 'patch-1',
        kind: EXAM_DRAFT_KIND.questionPatch,
        entityId: 'q-1',
        payload: { title: 'One' },
      }),
    ];
    const incoming = op({
      kind: EXAM_DRAFT_KIND.questionPatch,
      entityId: 'q-2',
      payload: { title: 'Two' },
    });
    expect(coalesceIncomingExamDraftOperation(pending, incoming, emptyContext())).toBeNull();
  });
});

describe('exam draft coalesce persistence and performance', () => {
  const storage = new ExamDraftStorage();

  async function simulateCoalescedEnqueues(patchCount: number): Promise<{
    insertCount: number;
    coalesceCount: number;
    finalOperationCount: number;
    httpReplayCount: number;
  }> {
    let localRevision = 0;
    let insertCount = 0;
    let coalesceCount = 0;

    for (let index = 0; index < patchCount; index += 1) {
      localRevision += 1;
      const incoming = op({
        id: `incoming-${index}`,
        kind: EXAM_DRAFT_KIND.questionPatch,
        entityId: 'client-q-1',
        sequence: localRevision,
        payload: productionHandleSaveMetaPatch({ title: `Title ${index}` }),
        questionIdentity: {
          kind: 'question',
          sourceQuestionId: 'client-q-1',
          clientQuestionId: 'client-q-1',
        },
      });
      const pending = await storage.listOperations(scope);
      const match = coalesceIncomingExamDraftOperation(pending, incoming, emptyContext());
      const snapshot = {
        scope,
        physicalExamId: 'exam-1',
        baseVersion: null,
        localRevision,
        updatedAt: Date.now(),
        data: {},
      };
      if (match) {
        coalesceCount += 1;
        await storage.saveCoalescedOperationUpdate(snapshot, {
          ...match.target,
          payload: match.mergedPayload,
          createdAt: Date.now(),
        });
      } else {
        insertCount += 1;
        await storage.saveChange(snapshot, {
          ...incoming,
          scope,
          physicalExamId: 'exam-1',
          sequence: localRevision,
          status: 'pending',
        });
      }
    }

    const finalOperationCount = (await storage.listOperations(scope)).length;

    const updateExamQuestion = jest
      .spyOn(examApi, 'updateExamQuestion')
      .mockResolvedValue({
        success: true,
        message: '',
        data: {
          id: 'server-q-1',
          title: 'Title',
          type: 'SINGLE_CHOICE',
          explanation: null,
          points: 1,
          order: 1,
          options: [],
        } as never,
      });

    const ops = await storage.listOperations(scope);
  let httpReplayCount = 0;
  for (const operation of ops) {
    if (operation.kind === EXAM_DRAFT_KIND.questionPatch) {
      const result = await replayExamDraftOperation(operation, {
        scopePhysicalExamId: 'exam-1',
        revisionIdMapping: null,
        clientQuestionIdToServerId: { 'client-q-1': 'server-q-1' },
        clientOptionIdToServerId: {},
      });
      if (result.outcome === 'acked') httpReplayCount += 1;
    }
  }
    updateExamQuestion.mockRestore();

    return { insertCount, coalesceCount, finalOperationCount, httpReplayCount };
  }

  beforeEach(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase('lms-instructor-exam-drafts');
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => resolve();
    });
  });

  it('measures operation and HTTP reduction for 20 rapid title edits', async () => {
    const patchCount = 20;
    const withoutCoalesceOperations = patchCount;
    const withoutCoalesceHttp = patchCount;

    const measured = await simulateCoalescedEnqueues(patchCount);

    expect(measured.insertCount).toBe(1);
    expect(measured.coalesceCount).toBe(patchCount - 1);
    expect(measured.finalOperationCount).toBe(1);
    expect(measured.httpReplayCount).toBe(1);

    expect(measured.finalOperationCount).toBeLessThan(withoutCoalesceOperations);
    expect(measured.httpReplayCount).toBeLessThan(withoutCoalesceHttp);

    // Reported for P1 acceptance (logged in CI output when this test runs).
    console.info(
      JSON.stringify({
        scenario: '20 rapid question title patches',
        operationsWithoutCoalesce: withoutCoalesceOperations,
        operationsWithCoalesce: measured.finalOperationCount,
        httpWithoutCoalesce: withoutCoalesceHttp,
        httpWithCoalesce: measured.httpReplayCount,
        indexedDbInserts: measured.insertCount,
        indexedDbCoalesceUpdates: measured.coalesceCount,
      }),
    );
  });

  it('persists merged payload across refresh (listOperations)', async () => {
    await simulateCoalescedEnqueues(5);
    const refreshed = await storage.listOperations(scope);
    expect(refreshed).toHaveLength(1);
    expect((refreshed[0]?.payload as { title?: string }).title).toBe('Title 4');
  });
});