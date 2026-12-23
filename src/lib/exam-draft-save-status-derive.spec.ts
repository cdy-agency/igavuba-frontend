import { deriveExamDraftSaveStatus } from './exam-draft-save-status';
import type { ExamDraftOperation } from './exam-draft-storage';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';

function pendingOp(id: string): ExamDraftOperation {
  return {
    id,
    scope: { userId: 'u', logicalExamId: 'l', revisionId: 'standalone' },
    physicalExamId: 'e1',
    entityId: 'q1',
    kind: EXAM_DRAFT_KIND.questionPatch,
    payload: {},
    sequence: 1,
    createdAt: 0,
    attempts: 0,
    nextAttemptAt: 0,
    status: 'pending',
  };
}

describe('deriveExamDraftSaveStatus', () => {
  it('never returns saved while debounced replay is scheduled', () => {
    expect(
      deriveExamDraftSaveStatus({
        remainingOps: [],
        debouncedReplayScheduled: true,
        persistInFlight: false,
        replayInFlight: false,
        browserOffline: false,
      }),
    ).toBe('editing');
  });

  it('never returns saved while IndexedDB persist is in flight', () => {
    expect(
      deriveExamDraftSaveStatus({
        remainingOps: [],
        debouncedReplayScheduled: false,
        persistInFlight: true,
        replayInFlight: false,
        browserOffline: false,
      }),
    ).toBe('editing');
  });

  it('returns saving while server replay is in flight', () => {
    expect(
      deriveExamDraftSaveStatus({
        remainingOps: [pendingOp('op-1')],
        debouncedReplayScheduled: false,
        persistInFlight: false,
        replayInFlight: true,
        browserOffline: false,
      }),
    ).toBe('saving');
  });

  it('returns conflict when any operation is conflicted', () => {
    expect(
      deriveExamDraftSaveStatus({
        remainingOps: [{ ...pendingOp('op-1'), status: 'conflict' }],
        debouncedReplayScheduled: false,
        persistInFlight: false,
        replayInFlight: false,
        browserOffline: false,
      }),
    ).toBe('conflict');
  });

  it('returns editing when ops are queued but sync has not started', () => {
    expect(
      deriveExamDraftSaveStatus({
        remainingOps: [pendingOp('op-1')],
        debouncedReplayScheduled: false,
        persistInFlight: false,
        replayInFlight: false,
        browserOffline: false,
      }),
    ).toBe('editing');
  });

  it('returns saved only when queue is empty and no timers or flights active', () => {
    expect(
      deriveExamDraftSaveStatus({
        remainingOps: [],
        debouncedReplayScheduled: false,
        persistInFlight: false,
        replayInFlight: false,
        browserOffline: false,
      }),
    ).toBe('saved');
  });
});