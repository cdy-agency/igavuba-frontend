import 'fake-indexeddb/auto';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import { EXAM_DRAFT_REVISION_LIVE, buildExamDraftScope } from './exam-draft-scope';
import { ExamDraftStorage, type ExamDraftOperation } from './exam-draft-storage';
import {
  coalesceIncomingExamDraftOperation,
  mergeQuestionPatchPayload,
  questionPatchPayloadsCoalesceCompatible,
} from './exam-draft-operation-coalesce';
import { markDraftQuestionTypeTransition } from './exam-draft-payload';
import { productionHandleSaveMetaPatch } from './exam-draft-test-payloads';
import { syncExamDraftScopeForPublication } from './exam-draft-publication';
import { QuestionType } from '@/types/question';
import * as examApi from '@/api/exam.api';
import { replayExamDraftOperation } from './exam-draft-replay';

jest.mock('@/api/exam.api');

const scope = buildExamDraftScope({
  userId: 'user-1',
  logicalExamId: 'logical-1',
  revisionId: EXAM_DRAFT_REVISION_LIVE,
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
    attempts: 0,
    nextAttemptAt: 0,
    status: 'pending',
    payloadEpoch: overrides.payloadEpoch ?? 1,
    inFlightEpoch: overrides.inFlightEpoch ?? null,
    ...overrides,
  };
}

describe('P1.1 metadata coalescing', () => {
  it('coalesces production-shaped handleSaveMeta payloads that repeat type', () => {
    const pending = [
      op({
        id: 'patch-1',
        kind: EXAM_DRAFT_KIND.questionPatch,
        entityId: 'q-1',
        payload: productionHandleSaveMetaPatch({ title: 'A' }),
      }),
    ];
    const incoming = op({
      kind: EXAM_DRAFT_KIND.questionPatch,
      entityId: 'q-1',
      payload: productionHandleSaveMetaPatch({ title: 'B', instructions: 'Read' }),
    });
    expect(questionPatchPayloadsCoalesceCompatible(
      pending[0]!.payload as never,
      incoming.payload as never,
    )).toBe(true);
    const result = coalesceIncomingExamDraftOperation(pending, incoming, {
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
      replayLeaseOperationId: null,
    });
    expect(result?.mergedPayload).toMatchObject({
      title: 'B',
      instructions: 'Read',
      type: QuestionType.SINGLE_CHOICE,
    });
  });

  it('does not coalesce true type transitions', () => {
    const pending = [
      op({
        kind: EXAM_DRAFT_KIND.questionPatch,
        entityId: 'q-1',
        payload: productionHandleSaveMetaPatch({ type: QuestionType.SINGLE_CHOICE }),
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
    expect(coalesceIncomingExamDraftOperation(pending, incoming, {
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
      replayLeaseOperationId: null,
    })).toBeNull();
  });
});

describe('P1.1 config merging', () => {
  it('deep-merges config for config-only updates', () => {
    const merged = mergeQuestionPatchPayload(
      productionHandleSaveMetaPatch({ config: { shuffleOptions: false, timeLimit: 30 } }),
      { config: { shuffleOptions: true } },
    );
    expect(merged.config).toEqual({ shuffleOptions: true, timeLimit: 30 });
  });

  it('replaces config on full metadata updates', () => {
    const merged = mergeQuestionPatchPayload(
      { config: { shuffleOptions: false, timeLimit: 30 } },
      productionHandleSaveMetaPatch({ config: { shuffleOptions: true } }),
    );
    expect(merged.config).toEqual({ shuffleOptions: true });
  });
});

describe('P1.1 replay claim and coalesce', () => {
  const storage = new ExamDraftStorage();

  beforeEach(async () => {
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase('lms-instructor-exam-drafts');
      request.onsuccess = () => resolve();
      request.onblocked = () => resolve();
    });
  });

  it('prevents coalescing into an in-flight operation and allows a new pending row', async () => {
    const snapshot = {
      scope,
      physicalExamId: 'exam-1',
      baseVersion: null,
      localRevision: 1,
      updatedAt: Date.now(),
      data: {},
    };
    const patch = op({
      id: 'patch-1',
      kind: EXAM_DRAFT_KIND.questionPatch,
      entityId: 'q-1',
      sequence: 1,
      payload: productionHandleSaveMetaPatch({ title: 'In flight' }),
    });
    await storage.saveChange(snapshot, { ...patch, scope, physicalExamId: 'exam-1', status: 'pending' });

    const claim = await storage.claimOperationForReplay(scope, 'patch-1');
    expect(claim.ok).toBe(true);

    const pending = await storage.listOperations(scope);
    expect(
      coalesceIncomingExamDraftOperation(
        pending,
        op({
          kind: EXAM_DRAFT_KIND.questionPatch,
          entityId: 'q-1',
          payload: productionHandleSaveMetaPatch({ title: 'Newer' }),
        }),
        { clientQuestionIdToServerId: {}, clientOptionIdToServerId: {}, replayLeaseOperationId: null },
      ),
    ).toBeNull();

    await storage.saveChange(
      {
        ...snapshot,
        localRevision: 2,
        updatedAt: Date.now(),
      },
      {
        ...op({
          id: 'patch-2',
          kind: EXAM_DRAFT_KIND.questionPatch,
          entityId: 'q-1',
          sequence: 2,
          payload: productionHandleSaveMetaPatch({ title: 'Newer' }),
        }),
        scope,
        physicalExamId: 'exam-1',
        status: 'pending',
      },
    );

    expect(await storage.listOperations(scope)).toHaveLength(2);
  });

  it('only deletes an operation when claim epoch still matches at acknowledgement', async () => {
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
        ...op({
          id: 'patch-1',
          kind: EXAM_DRAFT_KIND.questionPatch,
          entityId: 'q-1',
          sequence: 1,
          payload: { title: 'A' },
        }),
        scope,
        physicalExamId: 'exam-1',
        status: 'pending',
      },
    );
    const claim = await storage.claimOperationForReplay(scope, 'patch-1');
    expect(claim.ok).toBe(true);
    const coalescedSnapshot = {
      scope,
      physicalExamId: 'exam-1',
      baseVersion: null,
      localRevision: 2,
      updatedAt: Date.now(),
      data: {},
    };
    await expect(
      storage.saveCoalescedOperationUpdate(coalescedSnapshot, {
        ...(await storage.listOperations(scope))[0]!,
        payload: { title: 'B' },
        createdAt: Date.now(),
      }),
    ).rejects.toThrow('in-flight');

    if (!claim.ok) throw new Error('expected claim');
    const ack = await storage.acknowledgeOperationIfClaimMatches(scope, 'patch-1', claim.claimedEpoch);
    expect(ack).toBe('deleted');
    expect(await storage.listOperations(scope)).toHaveLength(0);
  });
});

describe('P1.1 ordering scenarios', () => {
  it('blocks coalescing new edits after a queued delete', () => {
    const pending = [
      op({
        id: 'patch-1',
        kind: EXAM_DRAFT_KIND.questionPatch,
        entityId: 'q-1',
        sequence: 1,
        payload: productionHandleSaveMetaPatch({ title: 'Old' }),
      }),
      op({
        id: 'del-1',
        kind: EXAM_DRAFT_KIND.questionDelete,
        entityId: 'q-1',
        sequence: 2,
        payload: {},
      }),
    ];
    const incoming = op({
      kind: EXAM_DRAFT_KIND.questionPatch,
      entityId: 'q-1',
      sequence: 3,
      payload: productionHandleSaveMetaPatch({ title: 'New' }),
    });
    expect(
      coalesceIncomingExamDraftOperation(pending, incoming, {
        clientQuestionIdToServerId: {},
        clientOptionIdToServerId: {},
        replayLeaseOperationId: null,
      }),
    ).toBeNull();
  });
});

describe('P1.1 realistic performance', () => {
  const storage = new ExamDraftStorage();

  beforeEach(async () => {
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase('lms-instructor-exam-drafts');
      request.onsuccess = () => resolve();
      request.onblocked = () => resolve();
    });
  });

  it('measures coalescing for 20 production-shaped metadata patches', async () => {
    const patchCount = 20;
    let localRevision = 0;
    let inserts = 0;
    let coalesceUpdates = 0;
    let replayAttempts = 0;

    for (let index = 0; index < patchCount; index += 1) {
      localRevision += 1;
      const incoming = op({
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
      const match = coalesceIncomingExamDraftOperation(pending, incoming, {
        clientQuestionIdToServerId: {},
        clientOptionIdToServerId: {},
        replayLeaseOperationId: null,
      });
      const snapshot = {
        scope,
        physicalExamId: 'exam-1',
        baseVersion: null,
        localRevision,
        updatedAt: Date.now(),
        data: {},
      };
      if (match) {
        coalesceUpdates += 1;
        await storage.saveCoalescedOperationUpdate(snapshot, {
          ...match.target,
          payload: match.mergedPayload,
          createdAt: Date.now(),
        });
      } else {
        inserts += 1;
        await storage.saveChange(snapshot, {
          ...incoming,
          scope,
          physicalExamId: 'exam-1',
          status: 'pending',
        });
      }
    }

    const updateExamQuestion = jest.spyOn(examApi, 'updateExamQuestion').mockResolvedValue({
      success: true,
      message: '',
      data: productionHandleSaveMetaPatch({ title: 'Final' }) as never,
    });

    const ops = await storage.listOperations(scope);
    let http = 0;
    for (const operation of ops) {
      const claim = await storage.claimOperationForReplay(scope, operation.id);
      if (!claim.ok) continue;
      replayAttempts += 1;
      const result = await replayExamDraftOperation(
        { ...claim.operation, payload: claim.claimedPayload },
        {
          scopePhysicalExamId: 'exam-1',
          revisionIdMapping: null,
          clientQuestionIdToServerId: { 'client-q-1': 'server-q-1' },
          clientOptionIdToServerId: {},
        },
      );
      if (result.outcome === 'acked') http += 1;
      await storage.acknowledgeOperationIfClaimMatches(scope, operation.id, claim.claimedEpoch);
    }

    expect(ops).toHaveLength(1);
    expect(inserts).toBe(1);
    expect(coalesceUpdates).toBe(patchCount - 1);
    expect(http).toBe(1);
    expect(replayAttempts).toBe(1);

    console.info(
      JSON.stringify({
        scenario: '20 production handleSaveMeta patches',
        operationRows: ops.length,
        indexedDbInserts: inserts,
        indexedDbCoalesceUpdates: coalesceUpdates,
        httpRequests: http,
        replayAttempts,
      }),
    );

    updateExamQuestion.mockRestore();
  });
});

describe('P1.1 publication waits', () => {
  it('returns timeout when persistInFlight never clears', async () => {
    jest.useFakeTimers();
    const promise = syncExamDraftScopeForPublication({
      browserOffline: false,
      debouncedReplayScheduled: false,
      persistInFlight: () => true,
      replayInFlight: () => false,
      clearDebouncedReplay: () => undefined,
      flushReplay: async () => undefined,
      listOperations: async () => [],
      physicalExamId: 'exam-1',
      expectedPhysicalExamId: 'exam-1',
    });
    await jest.advanceTimersByTimeAsync(31_000);
    const result = await promise;
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('timeout');
    jest.useRealTimers();
  });

  it('waits for replay and pending operations', async () => {
    let remaining = [op({ kind: EXAM_DRAFT_KIND.questionPatch, entityId: 'q', payload: { title: 'x' } })];
    const flushReplay = jest.fn(async () => {
      remaining = [];
    });
    const result = await syncExamDraftScopeForPublication({
      browserOffline: false,
      debouncedReplayScheduled: false,
      persistInFlight: () => false,
      replayInFlight: () => false,
      clearDebouncedReplay: () => undefined,
      flushReplay,
      listOperations: async () => remaining,
      physicalExamId: 'exam-1',
      expectedPhysicalExamId: 'exam-1',
    });
    expect(flushReplay).toHaveBeenCalled();
    expect(result.ok).toBe(true);
  });
});