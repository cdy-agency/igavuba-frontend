import { remapQuestionIdList } from './exam-draft-id-remap';

describe('remapQuestionIdList', () => {
  const mapping = {
    physicalExamId: 'exam-draft',
    bySourceQuestionId: { 'q-live-1': 'q-draft-1', 'q-live-2': 'q-draft-2' },
    byClientQuestionId: {},
    bySourceOptionId: {},
  };

  it('conflicts when a reorder references an id absent from the clone map', () => {
    const result = remapQuestionIdList(['q-live-1', 'q-unknown'], mapping, {});
    expect(result.ok).toBe(false);
  });

  it('remaps reorder payload after revision transition', () => {
    const result = remapQuestionIdList(['q-live-2', 'q-live-1'], mapping, {});
    expect(result).toEqual({ ok: true, questionIds: ['q-draft-2', 'q-draft-1'] });
  });

  it('prefers client question ids for ops enqueued before first ack', () => {
    const result = remapQuestionIdList(
      ['client-q-1'],
      mapping,
      { 'client-q-1': 'q-server-new' },
    );
    expect(result).toEqual({ ok: true, questionIds: ['q-server-new'] });
  });
});