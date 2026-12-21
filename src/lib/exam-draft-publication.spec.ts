import 'fake-indexeddb/auto';
import {
  ExamDraftPublicationCoordinator,
  classifyRemainingOperations,
  syncExamDraftScopeForPublication,
  type ExamDraftPublicationContext,
} from './exam-draft-publication';
import { ExamDraftStorage } from './exam-draft-storage';
import { buildExamDraftScope } from './exam-draft-scope';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';

const scope = (revisionId: string) =>
  buildExamDraftScope({
    userId: 'user-1',
    logicalExamId: 'logical-exam-1',
    revisionId,
  });

let operationCounter = 0;

function pendingOperation(revisionId: string, status: 'pending' | 'failed' | 'conflict' = 'pending') {
  const s = scope(revisionId);
  operationCounter += 1;
  return {
    id: `op-${operationCounter}`,
    scope: s,
    physicalExamId: 'exam-1',
    entityId: 'q-1',
    kind: EXAM_DRAFT_KIND.questionPatch,
    payload: { title: 'x' },
    sequence: 1,
    createdAt: Date.now(),
    attempts: 0,
    nextAttemptAt: 0,
    status,
  };
}

function publicationContext(
  overrides: Partial<ExamDraftPublicationContext> = {},
): ExamDraftPublicationContext {
  const storage = new ExamDraftStorage();
  return {
    userId: 'user-1',
    courseId: 'course-1',
    revisionId: 'ws-1',
    intent: 'publish',
    courseLogicalExamIds: ['logical-exam-1'],
    examLabels: [
      {
        logicalExamId: 'logical-exam-1',
        physicalExamId: 'exam-1',
        title: 'Midterm',
        moduleTitle: 'Module A',
      },
    ],
    storage,
    verifyCheckpoint: async () => ({ ok: true, revisionId: 'ws-1' }),
    syncUnmountedScopes: async () => null,
    ...overrides,
  };
}

describe('exam draft publication', () => {
  describe('classifyRemainingOperations', () => {
    it('blocks when operations failed or conflicted', () => {
      expect(
        classifyRemainingOperations([pendingOperation('ws-1', 'failed')], false, false, false, false)
          .blocked,
      ).toBe('failed');
      expect(
        classifyRemainingOperations([pendingOperation('ws-1', 'conflict')], false, false, false, false)
          .blocked,
      ).toBe('conflict');
    });

    it('blocks offline when pending ops remain', () => {
      const result = classifyRemainingOperations([pendingOperation('ws-1')], true, false, false, false);
      expect(result.blocked).toBe('offline');
    });
  });

  describe('syncExamDraftScopeForPublication', () => {
    it('flushes debounced replay and drains pending operations', async () => {
      let debouncedScheduled = true;
      let remaining = [pendingOperation('ws-1')];
      const flushReplay = jest.fn(async () => {
        remaining = [];
      });

      const result = await syncExamDraftScopeForPublication({
        browserOffline: false,
        debouncedReplayScheduled: debouncedScheduled,
        persistInFlight: () => false,
        replayInFlight: () => false,
        clearDebouncedReplay: () => {
          debouncedScheduled = false;
        },
        flushReplay,
        listOperations: async () => remaining,
        physicalExamId: 'exam-1',
        expectedPhysicalExamId: 'exam-1',
      });

      expect(flushReplay).toHaveBeenCalled();
      expect(debouncedScheduled).toBe(false);
      expect(result).toEqual({ ok: true, physicalExamId: 'exam-1' });
    });

    it('blocks when operations remain failed after replay', async () => {
      const result = await syncExamDraftScopeForPublication({
        browserOffline: false,
        debouncedReplayScheduled: false,
        persistInFlight: () => false,
        replayInFlight: () => false,
        clearDebouncedReplay: () => undefined,
        flushReplay: async () => undefined,
        listOperations: async () => [pendingOperation('ws-1', 'failed')],
        physicalExamId: 'exam-1',
        expectedPhysicalExamId: 'exam-1',
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe('failed');
    });

    it('blocks while offline with pending operations', async () => {
      const result = await syncExamDraftScopeForPublication({
        browserOffline: true,
        debouncedReplayScheduled: false,
        persistInFlight: () => false,
        replayInFlight: () => false,
        clearDebouncedReplay: () => undefined,
        flushReplay: async () => undefined,
        listOperations: async () => [pendingOperation('ws-1')],
        physicalExamId: 'exam-1',
        expectedPhysicalExamId: 'exam-1',
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe('offline');
    });
  });

  describe('ExamDraftPublicationCoordinator', () => {
    it('rejects concurrent publish attempts', async () => {
      const coordinator = new ExamDraftPublicationCoordinator();
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });

      coordinator.register({
        logicalExamId: 'logical-exam-1',
        syncScopeForPublication: async () => {
          await gate;
          return { ok: true, physicalExamId: 'exam-1' };
        },
      });

      const context = publicationContext();

      const first = coordinator.prepareForPublication(context);
      const second = await coordinator.prepareForPublication(context);
      expect(second.ok).toBe(false);
      if (!second.ok) expect(second.reason).toBe('concurrent_publication');

      release();
      const firstResult = await first;
      expect(firstResult.ok).toBe(true);
    });

    it('blocks when revision state changes during synchronization', async () => {
      const coordinator = new ExamDraftPublicationCoordinator();
      coordinator.register({
        logicalExamId: 'logical-exam-1',
        syncScopeForPublication: async () => ({ ok: true, physicalExamId: 'exam-1' }),
      });

      let calls = 0;
      const result = await coordinator.prepareForPublication(
        publicationContext({
          verifyCheckpoint: async () => {
            calls += 1;
            if (calls === 1) {
              return { ok: true, revisionId: 'ws-1' };
            }
            return { ok: false, revisionId: 'ws-2', message: 'changed' };
          },
        }),
      );

      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe('revision_mismatch');
    });

    it('blocks when unmounted sync reports pending work', async () => {
      const coordinator = new ExamDraftPublicationCoordinator();
      const result = await coordinator.prepareForPublication(
        publicationContext({
          syncUnmountedScopes: async () => ({
            ok: false,
            reason: 'pending_sync',
            message: 'Exam "Midterm (Module A)" has unsaved or unsynced changes.',
            logicalExamId: 'logical-exam-1',
          }),
        }),
      );

      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe('pending_sync');
    });

    it('allows publish after mounted scope sync succeeds', async () => {
      const coordinator = new ExamDraftPublicationCoordinator();
      coordinator.register({
        logicalExamId: 'logical-exam-1',
        flushLocalEditsToQueue: async () => undefined,
        syncScopeForPublication: async () => ({ ok: true, physicalExamId: 'exam-1' }),
      });

      const result = await coordinator.prepareForPublication(publicationContext());
      expect(result).toEqual({ ok: true });
    });

    it('does not mutate IndexedDB when prepare completes without syncing that scope', async () => {
      const storage = new ExamDraftStorage();
      const revisionId = 'ws-preserve-conflict';
      const s = buildExamDraftScope({
        userId: 'user-1',
        logicalExamId: 'logical-preserve',
        revisionId,
      });
      await storage.saveChange(
        {
          scope: s,
          physicalExamId: 'exam-1',
          baseVersion: null,
          localRevision: 1,
          updatedAt: Date.now(),
          data: { meta: { title: 'Local' } },
        },
        {
          ...pendingOperation(revisionId),
          scope: s,
        },
      );

      const coordinator = new ExamDraftPublicationCoordinator();
      const result = await coordinator.prepareForPublication(
        publicationContext({
          storage,
          revisionId,
          courseLogicalExamIds: [],
          verifyCheckpoint: async () => ({ ok: true, revisionId }),
        }),
      );

      expect(result.ok).toBe(true);
      const draft = await storage.readDraft(s);
      expect(draft?.data).toEqual({ meta: { title: 'Local' } });
      expect(await storage.listOperations(s)).toHaveLength(1);
    });
  });
});