import {
  remapByOrderOnly,
  remapOperationEntityId,
  type ExamQuestionIdMapping,
  type ExamQuestionOperationIdentity,
} from './exam-draft-question-identity';

const mapping: ExamQuestionIdMapping = {
  physicalExamId: 'exam-phys-new',
  bySourceQuestionId: { 'q-old': 'q-new' },
  byClientQuestionId: { 'client-q-1': 'q-from-client' },
  bySourceOptionId: { 'opt-old': 'opt-new' },
};

describe('exam-draft-question-identity', () => {
  it('remapByOrderOnly always conflicts', () => {
    expect(remapByOrderOnly().ok).toBe(false);
  });

  it('remaps by clientQuestionId', () => {
    const identity: ExamQuestionOperationIdentity = {
      kind: 'question',
      sourceQuestionId: 'q-old',
      clientQuestionId: 'client-q-1',
      order: 3,
    };
    const result = remapOperationEntityId('q-old', identity, mapping);
    expect(result).toEqual({ ok: true, entityId: 'q-from-client', physicalExamId: 'exam-phys-new' });
  });

  it('remaps by sourceQuestionId when client id absent', () => {
    const identity: ExamQuestionOperationIdentity = {
      kind: 'question',
      sourceQuestionId: 'q-old',
    };
    expect(remapOperationEntityId('q-old', identity, mapping)).toEqual({
      ok: true,
      entityId: 'q-new',
      physicalExamId: 'exam-phys-new',
    });
  });

  it('conflicts when mapping is null', () => {
    expect(remapOperationEntityId('q-old', undefined, null).ok).toBe(false);
  });

  it('conflicts when order would be only hint (no map)', () => {
    const identity: ExamQuestionOperationIdentity = {
      kind: 'question',
      sourceQuestionId: 'unknown',
      order: 1,
    };
    expect(remapOperationEntityId('unknown', identity, mapping).ok).toBe(false);
  });

  it('refuses replay when live id is absent from explicit clone map (no position fallback)', () => {
    expect(
      remapOperationEntityId(
        'live-reordered-away',
        { kind: 'question', sourceQuestionId: 'live-reordered-away' },
        {
          physicalExamId: 'draft-exam',
          bySourceQuestionId: { 'live-other': 'draft-other' },
          byClientQuestionId: {},
        },
      ).ok,
    ).toBe(false);
  });

  it('does not map a different question that merely shares order', () => {
    const identity: ExamQuestionOperationIdentity = {
      kind: 'question',
      sourceQuestionId: 'question-at-order-2',
      order: 2,
    };
    const partialMapping: ExamQuestionIdMapping = {
      physicalExamId: 'exam-phys-new',
      bySourceQuestionId: { 'other-id': 'target-id' },
      byClientQuestionId: {},
    };
    expect(remapOperationEntityId('question-at-order-2', identity, partialMapping).ok).toBe(
      false,
    );
  });
});