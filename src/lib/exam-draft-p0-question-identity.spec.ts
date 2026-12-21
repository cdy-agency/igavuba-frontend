import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import type { ExamDraftOperation } from './exam-draft-storage';
import { replayExamDraftOperation } from './exam-draft-replay';
import { hasNewerPendingQuestionPatch } from './exam-draft-pending-question-patch';
import * as examApi from '@/api/exam.api';
import { QuestionType } from '@/types/question';

jest.mock('@/api/exam.api');

function operation(overrides: Partial<ExamDraftOperation>): ExamDraftOperation {
  return {
    id: 'op-1',
    scope: { userId: 'u1', logicalExamId: 'logic-1', revisionId: 'ws-1' },
    physicalExamId: 'exam-1',
    entityId: 'server-q-1',
    kind: EXAM_DRAFT_KIND.questionPatch,
    payload: { title: 'First' },
    questionIdentity: { kind: 'question', sourceQuestionId: 'server-q-1' },
    sequence: 1,
    createdAt: 1,
    attempts: 0,
    nextAttemptAt: 0,
    status: 'pending',
    ...overrides,
  };
}

describe('exam draft P0 question identity', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('returns patched question body from question.patch replay', async () => {
    jest.spyOn(examApi, 'updateExamQuestion').mockResolvedValue({
      success: true,
      message: '',
      data: {
        id: 'server-q-1',
        title: 'First',
        type: QuestionType.SINGLE_CHOICE,
        explanation: null,
        points: 1,
        order: 1,
        options: [],
      },
    });

    const result = await replayExamDraftOperation(operation({}), {
      scopePhysicalExamId: 'exam-1',
      revisionIdMapping: null,
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });

    expect(result.outcome).toBe('acked');
    expect(result.patchedQuestion?.questionId).toBe('server-q-1');
    expect(result.patchedQuestion?.data.title).toBe('First');
  });

  it('detects newer pending question patch for stale ack guard', () => {
    const acked = operation({ id: 'op-1', sequence: 1, payload: { title: 'A' } });
    const pending = [
      acked,
      operation({ id: 'op-2', sequence: 2, payload: { title: 'B' } }),
    ];
    expect(
      hasNewerPendingQuestionPatch(pending, acked, 'server-q-1', {}),
    ).toBe(true);
  });

  it('does not treat same sequence or older operations as newer', () => {
    const acked = operation({ id: 'op-2', sequence: 2 });
    const pending = [
      operation({ id: 'op-1', sequence: 1 }),
      acked,
    ];
    expect(
      hasNewerPendingQuestionPatch(pending, acked, 'server-q-1', {}),
    ).toBe(false);
  });

  it('matches newer pending patch via client question id mapping', () => {
    const acked = operation({
      id: 'op-1',
      sequence: 1,
      entityId: 'client-q-1',
      payload: { title: 'A' },
    });
    const pending = [
      acked,
      operation({
        id: 'op-2',
        sequence: 2,
        entityId: 'client-q-1',
        payload: { title: 'B' },
      }),
    ];
    expect(
      hasNewerPendingQuestionPatch(pending, acked, 'server-q-1', {
        'client-q-1': 'server-q-1',
      }),
    ).toBe(true);
  });
});