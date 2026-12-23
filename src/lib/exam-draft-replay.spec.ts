import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import type { ExamDraftOperation } from './exam-draft-storage';
import { replayExamDraftOperation } from './exam-draft-replay';
import * as examApi from '@/api/exam.api';
import { QuestionType } from '@/types/question';

jest.mock('@/api/exam.api');

function baseOperation(overrides: Partial<ExamDraftOperation>): ExamDraftOperation {
  return {
    id: 'op-1',
    scope: { userId: 'u1', logicalExamId: 'logic-1', revisionId: 'ws-1' },
    physicalExamId: 'exam-live',
    entityId: 'q-live',
    kind: EXAM_DRAFT_KIND.questionPatch,
    payload: { title: 'Updated' },
    questionIdentity: { kind: 'question', sourceQuestionId: 'q-live' },
    sequence: 1,
    createdAt: Date.now(),
    attempts: 0,
    nextAttemptAt: 0,
    status: 'pending',
    ...overrides,
  };
}

describe('replayExamDraftOperation', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('maps question patches through explicit clone id map', async () => {
    const updateExamQuestion = jest
      .spyOn(examApi, 'updateExamQuestion')
      .mockResolvedValue({ success: true, message: '', data: {} as never });

    const result = await replayExamDraftOperation(baseOperation({}), {
      scopePhysicalExamId: 'exam-draft',
      revisionIdMapping: {
        physicalExamId: 'exam-draft',
        bySourceQuestionId: { 'q-live': 'q-draft' },
        byClientQuestionId: {},
        bySourceOptionId: {},
      },
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });

    expect(result.outcome).toBe('acked');
    expect(updateExamQuestion).toHaveBeenCalledWith('q-draft', { title: 'Updated' });
    expect(result.patchedQuestion?.questionId).toBe('q-draft');
  });

  it('returns patched question data from updateExamQuestion response', async () => {
    const updateExamQuestion = jest.spyOn(examApi, 'updateExamQuestion').mockResolvedValue({
      success: true,
      message: '',
      data: {
        id: 'q-draft',
        title: 'Updated',
        type: QuestionType.SINGLE_CHOICE,
        explanation: null,
        points: 1,
        order: 1,
        options: [],
      },
    });

    const result = await replayExamDraftOperation(baseOperation({}), {
      scopePhysicalExamId: 'exam-draft',
      revisionIdMapping: {
        physicalExamId: 'exam-draft',
        bySourceQuestionId: { 'q-live': 'q-draft' },
        byClientQuestionId: {},
        bySourceOptionId: {},
      },
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });

    expect(result.patchedQuestion?.questionId).toBe('q-draft');
    expect(result.patchedQuestion?.data.title).toBe('Updated');
    expect(updateExamQuestion).toHaveBeenCalled();
  });

  it('skips duplicate question create when client id was already acked', async () => {
    const createExamQuestion = jest.spyOn(examApi, 'createExamQuestion');
    const result = await replayExamDraftOperation(
      baseOperation({
        kind: EXAM_DRAFT_KIND.questionCreate,
        entityId: 'client-q-1',
        payload: {
          title: 'New',
          type: 'SINGLE_CHOICE' as const,
          points: 1,
          clientQuestionId: 'client-q-1',
        },
      }),
      {
        scopePhysicalExamId: 'exam-1',
        revisionIdMapping: null,
        clientQuestionIdToServerId: { 'client-q-1': 'q-server-1' },
        clientOptionIdToServerId: {},
      },
    );
    expect(result.outcome).toBe('acked');
    expect(createExamQuestion).not.toHaveBeenCalled();
  });

  it('strips draft-only fields before creating a question option', async () => {
    const createExamQuestionOption = jest
      .spyOn(examApi, 'createExamQuestionOption')
      .mockResolvedValue({ success: true, message: '', data: { id: 'opt-1' } as never });

    await replayExamDraftOperation(
      baseOperation({
        kind: EXAM_DRAFT_KIND.optionCreate,
        entityId: 'client-o-1',
        physicalExamId: 'exam-1',
        questionIdentity: {
          kind: 'questionOption',
          sourceQuestionId: 'q-live',
          clientOptionId: 'client-o-1',
        },
        payload: {
          questionId: 'q-live',
          clientOptionId: 'client-o-1',
          text: 'Option A',
          isCorrect: true,
          order: 1,
        },
      }),
      {
        scopePhysicalExamId: 'exam-1',
        revisionIdMapping: null,
        clientQuestionIdToServerId: {},
        clientOptionIdToServerId: {},
      },
    );

    expect(createExamQuestionOption).toHaveBeenCalledWith('q-live', {
      text: 'Option A',
      isCorrect: true,
      order: 1,
    });
  });

  it('acks option delete for unmapped client option without calling the API', async () => {
    const deleteExamQuestionOption = jest.spyOn(examApi, 'deleteExamQuestionOption');
    const result = await replayExamDraftOperation(
      baseOperation({
        kind: EXAM_DRAFT_KIND.optionDelete,
        entityId: 'client-o-pending',
        payload: {},
        questionIdentity: {
          kind: 'questionOption',
          sourceQuestionId: 'q-1',
          sourceOptionId: 'client-o-pending',
        },
      }),
      {
        scopePhysicalExamId: 'exam-1',
        revisionIdMapping: null,
        clientQuestionIdToServerId: {},
        clientOptionIdToServerId: {},
      },
    );
    expect(result.outcome).toBe('acked');
    expect(result.cancelPendingClientOptionId).toBe('client-o-pending');
    expect(deleteExamQuestionOption).not.toHaveBeenCalled();
  });

  it('defers option patch for unmapped client option id without calling the API', async () => {
    const updateExamQuestionOption = jest.spyOn(examApi, 'updateExamQuestionOption');
    const result = await replayExamDraftOperation(
      baseOperation({
        kind: EXAM_DRAFT_KIND.optionPatch,
        entityId: 'client-o-pending',
        payload: { isCorrect: true },
        questionIdentity: {
          kind: 'questionOption',
          sourceQuestionId: 'client-q-1',
          sourceOptionId: 'client-o-pending',
          clientOptionId: 'client-o-pending',
        },
      }),
      {
        scopePhysicalExamId: 'exam-1',
        revisionIdMapping: null,
        clientQuestionIdToServerId: { 'client-q-1': 'q-server-1' },
        clientOptionIdToServerId: {},
      },
    );
    expect(result.outcome).toBe('defer');
    expect(updateExamQuestionOption).not.toHaveBeenCalled();
  });

  it('defers option patch when a question server id was mistakenly targeted', async () => {
    const updateExamQuestionOption = jest.spyOn(examApi, 'updateExamQuestionOption');
    const result = await replayExamDraftOperation(
      baseOperation({
        kind: EXAM_DRAFT_KIND.optionPatch,
        entityId: 'q-server-question',
        payload: { isCorrect: true },
        questionIdentity: {
          kind: 'questionOption',
          sourceQuestionId: 'client-q-1',
          sourceOptionId: 'client-o-1',
          clientOptionId: 'client-o-1',
        },
      }),
      {
        scopePhysicalExamId: 'exam-1',
        revisionIdMapping: null,
        clientQuestionIdToServerId: { 'client-q-1': 'q-server-question' },
        clientOptionIdToServerId: { 'client-o-1': 'q-server-question' },
      },
    );
    expect(result.outcome).toBe('defer');
    expect(updateExamQuestionOption).not.toHaveBeenCalled();
  });

  it('patches mapped client option id through clientOptionIdToServerId', async () => {
    const updateExamQuestionOption = jest
      .spyOn(examApi, 'updateExamQuestionOption')
      .mockResolvedValue({ success: true, message: '', data: {} as never });

    const result = await replayExamDraftOperation(
      baseOperation({
        kind: EXAM_DRAFT_KIND.optionPatch,
        entityId: 'client-o-1',
        payload: { isCorrect: true },
        questionIdentity: {
          kind: 'questionOption',
          sourceQuestionId: 'q-1',
          sourceOptionId: 'client-o-1',
          clientOptionId: 'client-o-1',
        },
      }),
      {
        scopePhysicalExamId: 'exam-1',
        revisionIdMapping: null,
        clientQuestionIdToServerId: {},
        clientOptionIdToServerId: { 'client-o-1': 'opt-server-1' },
      },
    );
    expect(result.outcome).toBe('acked');
    expect(updateExamQuestionOption).toHaveBeenCalledWith('opt-server-1', { isCorrect: true });
  });

  it('returns retry on network failure without acknowledging the operation', async () => {
    jest.spyOn(examApi, 'updateExamQuestion').mockRejectedValue(new Error('network'));
    const result = await replayExamDraftOperation(baseOperation({}), {
      scopePhysicalExamId: 'exam-draft',
      revisionIdMapping: {
        physicalExamId: 'exam-draft',
        bySourceQuestionId: { 'q-live': 'q-draft' },
        byClientQuestionId: {},
      },
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });
    expect(result.outcome).toBe('retry');
  });

  it('conflicts when revision identity is incomplete and physical exam changed', async () => {
    const result = await replayExamDraftOperation(baseOperation({ physicalExamId: 'exam-live' }), {
      scopePhysicalExamId: 'exam-draft',
      revisionIdMapping: null,
      revisionIdentityIncomplete: true,
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });
    expect(result.outcome).toBe('defer');
  });

  it('patches server question ids on the same exam when only client create maps exist', async () => {
    const updateExamQuestion = jest
      .spyOn(examApi, 'updateExamQuestion')
      .mockResolvedValue({ success: true, message: '', data: {} as never });

    const result = await replayExamDraftOperation(
      baseOperation({
        entityId: 'q-server-1',
        physicalExamId: 'exam-1',
        questionIdentity: { kind: 'question', sourceQuestionId: 'q-server-1' },
      }),
      {
        scopePhysicalExamId: 'exam-1',
        revisionIdMapping: null,
        clientQuestionIdToServerId: { 'client-q-1': 'q-new' },
        clientOptionIdToServerId: {},
      },
    );

    expect(result.outcome).toBe('acked');
    expect(updateExamQuestion).toHaveBeenCalledWith('q-server-1', { title: 'Updated' });
  });

  it('defers question patch for unmapped client question id', async () => {
    const updateExamQuestion = jest.spyOn(examApi, 'updateExamQuestion');
    const result = await replayExamDraftOperation(
      baseOperation({
        entityId: 'client-q-pending',
        physicalExamId: 'exam-1',
        questionIdentity: {
          kind: 'question',
          sourceQuestionId: 'client-q-pending',
          clientQuestionId: 'client-q-pending',
        },
      }),
      {
        scopePhysicalExamId: 'exam-1',
        revisionIdMapping: null,
        clientQuestionIdToServerId: {},
        clientOptionIdToServerId: {},
      },
    );
    expect(result.outcome).toBe('defer');
    expect(updateExamQuestion).not.toHaveBeenCalled();
  });

  it('returns conflict when clone map cannot resolve the target question', async () => {
    const result = await replayExamDraftOperation(baseOperation({}), {
      scopePhysicalExamId: 'exam-draft',
      revisionIdMapping: {
        physicalExamId: 'exam-draft',
        bySourceQuestionId: {},
        byClientQuestionId: {},
      },
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });

    expect(result.outcome).toBe('conflict');
  });
});