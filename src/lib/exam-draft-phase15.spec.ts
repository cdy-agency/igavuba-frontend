import 'fake-indexeddb/auto';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import type { ExamDraftOperation } from './exam-draft-storage';
import { ExamDraftStorage, EXAM_DRAFT_DB_NAME } from './exam-draft-storage';
import { buildExamDraftScope, EXAM_DRAFT_REVISION_STANDALONE } from './exam-draft-scope';
import {
  classifyReplayTransportError,
  WAITING_FOR_DEPENDENCY_ERROR,
} from './exam-draft-replay-errors';
import {
  computeReplaySchedulerDelay,
  EXAM_DRAFT_STUCK_DEPENDENCY_MS,
  isStuckDependencyOperation,
} from './exam-draft-replay-scheduler';
import { deriveExamDraftSaveStatus } from './exam-draft-save-status';
import { classifyRemainingOperations } from './exam-draft-publication';
import { AxiosError, AxiosHeaders } from 'axios';
import * as examApi from '@/api/exam.api';
import { replayExamDraftOperation } from './exam-draft-replay';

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

describe('exam draft phase 1.5 recovery', () => {
  beforeEach(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(EXAM_DRAFT_DB_NAME);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => resolve();
    });
  });

  it('persists pending operations across simulated refresh (reload from IDB)', async () => {
    const storage = new ExamDraftStorage();
    const scope = buildExamDraftScope({
      userId: 'u1',
      logicalExamId: 'logic-refresh',
      revisionId: EXAM_DRAFT_REVISION_STANDALONE,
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
      pendingOp({ scope, id: 'op-pending', sequence: 1 }),
    );
    const reloaded = await storage.listOperations(scope);
    expect(reloaded).toHaveLength(1);
    expect(reloaded[0]?.status).toBe('pending');
  });

  it('schedules retry from nextAttemptAt without requiring another edit', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-01T12:00:00.000Z'));
    const future = Date.now() + 5_000;
    const delay = computeReplaySchedulerDelay([
      pendingOp({ nextAttemptAt: future, error: 'Server error; will retry' }),
    ]);
    expect(delay).toBeGreaterThan(0);
    expect(delay).toBeLessThanOrEqual(5_000);
    jest.useRealTimers();
  });

  it('detects stuck dependency sync state', () => {
    const now = Date.now();
    const stuckOp = pendingOp({
      error: WAITING_FOR_DEPENDENCY_ERROR,
      dependencyWaitSince: now - EXAM_DRAFT_STUCK_DEPENDENCY_MS - 1,
    });
    expect(isStuckDependencyOperation(stuckOp, now)).toBe(true);
    expect(
      deriveExamDraftSaveStatus({
        remainingOps: [stuckOp],
        debouncedReplayScheduled: false,
        persistInFlight: false,
        replayInFlight: false,
        browserOffline: false,
        now,
      }),
    ).toBe('stuck');
  });

  it('returns saved only when the operation queue is empty', () => {
    expect(
      deriveExamDraftSaveStatus({
        remainingOps: [],
        debouncedReplayScheduled: false,
        persistInFlight: false,
        replayInFlight: false,
        browserOffline: false,
      }),
    ).toBe('saved');
    expect(
      deriveExamDraftSaveStatus({
        remainingOps: [pendingOp({})],
        debouncedReplayScheduled: false,
        persistInFlight: false,
        replayInFlight: false,
        browserOffline: false,
      }),
    ).toBe('editing');
  });

  it('classifies exam ordering 409 as retry and other 409 as conflict', () => {
    const orderError = new AxiosError('Conflict', 'ERR', undefined, undefined, {
      status: 409,
      data: { message: 'Question order is already in use for this exam' },
      headers: {},
      statusText: 'Conflict',
      config: { headers: new AxiosHeaders() },
    });
    expect(classifyReplayTransportError(orderError).outcome).toBe('retry');

    const integrityError = new AxiosError('Conflict', 'ERR', undefined, undefined, {
      status: 409,
      data: { message: 'Course revision is locked' },
      headers: {},
      statusText: 'Conflict',
      config: { headers: new AxiosHeaders() },
    });
    expect(classifyReplayTransportError(integrityError).outcome).toBe('conflict');
  });

  it('surfaces validation messages for 400 responses', () => {
    const error = new AxiosError('Bad', 'ERR', undefined, undefined, {
      status: 400,
      data: { message: 'Section not found in this exam' },
      headers: {},
      statusText: 'Bad Request',
      config: { headers: new AxiosHeaders() },
    });
    const classified = classifyReplayTransportError(error);
    expect(classified.outcome).toBe('failed');
    expect(classified.message).toContain('Section not found');
  });

  it('defers on 404 when revision identity is incomplete', async () => {
    jest.spyOn(examApi, 'updateExamQuestion').mockRejectedValue(
      new AxiosError('Not found', 'ERR', undefined, undefined, {
        status: 404,
        data: { message: 'Exam question not found' },
        headers: {},
        statusText: 'Not Found',
        config: { headers: new AxiosHeaders() },
      }),
    );

    const result = await replayExamDraftOperation(
      pendingOp({
        entityId: 'q-mapped',
        questionIdentity: { kind: 'question', sourceQuestionId: 'q-mapped' },
      }),
      {
        scopePhysicalExamId: 'exam-1',
        revisionIdMapping: null,
        revisionIdentityIncomplete: true,
        clientQuestionIdToServerId: {},
        clientOptionIdToServerId: {},
      },
    );
    expect(result.outcome).toBe('defer');
  });

  it('blocks publication on integrity conflicts after sync classification', () => {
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

  it('blocks publication while stuck sync is active', () => {
    const now = Date.now();
    const stuckOp = pendingOp({
      error: WAITING_FOR_DEPENDENCY_ERROR,
      dependencyWaitSince: now - EXAM_DRAFT_STUCK_DEPENDENCY_MS - 1,
    });
    const blocked = classifyRemainingOperations([stuckOp], false, false, false, false);
    expect(blocked.blocked).toBe('pending_sync');
    expect(blocked.status).toBe('stuck');
  });
});