import 'fake-indexeddb/auto';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import type { ExamDraftOperation } from './exam-draft-storage';
import { ExamDraftStorage, EXAM_DRAFT_DB_NAME } from './exam-draft-storage';
import { buildExamDraftScope, EXAM_DRAFT_REVISION_STANDALONE } from './exam-draft-scope';
import { replayExamDraftOperation } from './exam-draft-replay';
import {
  INTEGRITY_CONFLICT_ERROR,
  isRecoverableSyncConflictOperation,
  reconcileOperationBeforeReplay,
} from './exam-draft-replay-errors';
import {
  MAX_EXAM_DRAFT_REPLAY_PASSES,
  nextOperationAfterReplayOutcome,
} from './exam-draft-operation-sync';
import { deriveExamDraftSaveStatus } from './exam-draft-save-status';
import { replayExamDraftScopeFromStorage } from './exam-draft-scope-replay';
import { classifyRemainingOperations } from './exam-draft-publication';
import * as examApi from '@/api/exam.api';
import { AxiosError, AxiosHeaders } from 'axios';
import { classifyReplayTransportError } from './exam-draft-replay-errors';

jest.mock('@/api/exam.api');

function pendingOp(overrides: Partial<ExamDraftOperation>): ExamDraftOperation {
  return {
    id: 'op-1',
    scope: buildExamDraftScope({
      userId: 'u1',
      logicalExamId: 'logic-1',
      revisionId: EXAM_DRAFT_REVISION_STANDALONE,
    }),
    physicalExamId: 'exam-1',
    entityId: 'client-q-1',
    kind: EXAM_DRAFT_KIND.questionPatch,
    payload: { title: 'Patched' },
    questionIdentity: { kind: 'question', sourceQuestionId: 'client-q-1', clientQuestionId: 'client-q-1' },
    sequence: 1,
    createdAt: Date.now(),
    attempts: 0,
    nextAttemptAt: 0,
    status: 'pending',
    ...overrides,
  };
}

describe('exam draft phase 1 autosave recovery', () => {
  beforeEach(async () => {
    jest.resetAllMocks();
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(EXAM_DRAFT_DB_NAME);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => resolve();
    });
  });

  it('defers question patch when client question id is not mapped yet', async () => {
    const result = await replayExamDraftOperation(pendingOp({}), {
      scopePhysicalExamId: 'exam-1',
      revisionIdMapping: null,
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });
    expect(result.outcome).toBe('defer');
    expect(examApi.updateExamQuestion).not.toHaveBeenCalled();
  });

  it('replays dependent patch after create mapping becomes available', async () => {
    const updateExamQuestion = jest
      .spyOn(examApi, 'updateExamQuestion')
      .mockResolvedValue({ success: true, message: '', data: {} as never });

    const first = await replayExamDraftOperation(pendingOp({}), {
      scopePhysicalExamId: 'exam-1',
      revisionIdMapping: null,
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });
    expect(first.outcome).toBe('defer');

    const second = await replayExamDraftOperation(pendingOp({}), {
      scopePhysicalExamId: 'exam-1',
      revisionIdMapping: null,
      clientQuestionIdToServerId: { 'client-q-1': 'q-server-1' },
      clientOptionIdToServerId: {},
    });
    expect(second.outcome).toBe('acked');
    expect(updateExamQuestion).toHaveBeenCalledWith('q-server-1', { title: 'Patched' });
  });

  it('reconciles a recoverable sync conflict back to pending', () => {
    const conflicted = pendingOp({
      status: 'conflict',
      error: INTEGRITY_CONFLICT_ERROR,
    });
    expect(isRecoverableSyncConflictOperation(conflicted)).toBe(true);
    const reconciled = reconcileOperationBeforeReplay(conflicted);
    expect(reconciled.status).toBe('pending');
    expect(reconciled.error).toBeUndefined();
  });

  it('does not reconcile physical exam mismatch conflicts', () => {
    const conflicted = pendingOp({
      status: 'conflict',
      error: 'Physical exam id no longer matches this draft scope',
    });
    expect(isRecoverableSyncConflictOperation(conflicted)).toBe(false);
    expect(reconcileOperationBeforeReplay(conflicted).status).toBe('conflict');
  });

  it('classifies validation errors as failed not infinite retry', () => {
    const error = new AxiosError('Bad request', 'ERR', undefined, undefined, {
      status: 400,
      data: { message: 'Bad request' },
      headers: {},
      statusText: 'Bad Request',
      config: { headers: new AxiosHeaders() },
    });
    const classified = classifyReplayTransportError(error);
    expect(classified.outcome).toBe('failed');
    const persistence = nextOperationAfterReplayOutcome(pendingOp({}), 'failed', {
      failedMessage: classified.message,
    });
    expect(persistence.type).toBe('failed');
    if (persistence.type === 'failed') {
      expect(persistence.operation.status).toBe('failed');
    }
  });

  it('classifies network errors as retry with backoff metadata', () => {
    const persistence = nextOperationAfterReplayOutcome(pendingOp({}), 'retry');
    expect(persistence.type).toBe('retry');
    if (persistence.type === 'retry') {
      expect(persistence.operation.status).toBe('pending');
      expect(persistence.operation.nextAttemptAt).toBeGreaterThan(Date.now());
    }
  });

  it('treats waiting-on-dependency pending ops as editing until replay starts', () => {
    const status = deriveExamDraftSaveStatus({
      remainingOps: [
        pendingOp({
          error: 'Waiting for dependent changes to sync',
          nextAttemptAt: Date.now() + 500,
        }),
      ],
      debouncedReplayScheduled: false,
      persistInFlight: false,
      replayInFlight: false,
      browserOffline: false,
    });
    expect(status).toBe('editing');
  });

  it('replays create then patch in one scoped pass without deleting ops', async () => {
    const storage = new ExamDraftStorage();
    const scope = buildExamDraftScope({
      userId: 'u1',
      logicalExamId: 'logic-phase1',
      revisionId: EXAM_DRAFT_REVISION_STANDALONE,
    });

    const createExamQuestion = jest
      .spyOn(examApi, 'createExamQuestion')
      .mockResolvedValue({
        success: true,
        message: '',
        data: { id: 'q-server-1', options: [] } as never,
      });
    const updateExamQuestion = jest
      .spyOn(examApi, 'updateExamQuestion')
      .mockResolvedValue({ success: true, message: '', data: {} as never });

    await storage.saveChange(
      {
        scope,
        physicalExamId: 'exam-1',
        baseVersion: null,
        localRevision: 1,
        updatedAt: Date.now(),
        data: {},
      },
      pendingOp({
        scope,
        id: 'op-create',
        kind: EXAM_DRAFT_KIND.questionCreate,
        entityId: 'client-q-1',
        payload: {
          title: 'New',
          type: 'SINGLE_CHOICE',
          points: 1,
          clientQuestionId: 'client-q-1',
        },
        questionIdentity: {
          kind: 'question',
          sourceQuestionId: 'client-q-1',
          clientQuestionId: 'client-q-1',
        },
        sequence: 1,
      }),
    );

    const draftAfterCreate = await storage.readDraft(scope);
    await storage.saveChange(
      {
        scope,
        physicalExamId: 'exam-1',
        baseVersion: null,
        localRevision: 2,
        updatedAt: Date.now(),
        data: draftAfterCreate?.data ?? {},
      },
      pendingOp({
        scope,
        id: 'op-patch',
        sequence: 2,
        payload: { title: 'Patched title' },
      }),
    );

    expect(MAX_EXAM_DRAFT_REPLAY_PASSES).toBeGreaterThanOrEqual(2);

    const result = await replayExamDraftScopeFromStorage(storage, scope);
    expect(await storage.listOperations(scope)).toHaveLength(0);
    expect(createExamQuestion).toHaveBeenCalled();
    expect(updateExamQuestion).toHaveBeenCalledWith('q-server-1', { title: 'Patched title' });
    expect(result.blocked.status).toBe('saved');
  });

  it('blocks publication on integrity conflicts after sync', () => {
    const blocked = classifyRemainingOperations(
      [
        pendingOp({
          status: 'conflict',
          error: 'Question id q-live is not present in the revision clone map',
        }),
      ],
      false,
      false,
      false,
      false,
    );
    expect(blocked.blocked).toBe('conflict');
  });

  it('allows publication pending_sync while dependencies are deferring', () => {
    const blocked = classifyRemainingOperations(
      [
        pendingOp({
          status: 'pending',
          error: 'Waiting for dependent changes to sync',
          nextAttemptAt: Date.now() + 200,
        }),
      ],
      false,
      false,
      false,
      false,
    );
    expect(blocked.blocked).toBe('pending_sync');
    expect(blocked.status).not.toBe('conflict');
  });
});