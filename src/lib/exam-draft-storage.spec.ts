import 'fake-indexeddb/auto';
import {
  EXAM_DRAFT_DB_NAME,
  EXAM_DRAFT_DB_VERSION,
  ExamDraftStorage,
  type ExamDraftOperation,
  type ExamDraftSnapshot,
} from './exam-draft-storage';
import {
  EXAM_DRAFT_REVISION_LIVE,
  buildExamDraftScope,
  examDraftScopeKey,
  type ExamDraftScope,
} from './exam-draft-scope';

function scope(
  revisionId: string,
  logicalExamId = 'logical-exam-1',
): ExamDraftScope {
  return buildExamDraftScope({
    userId: 'user-1',
    logicalExamId,
    revisionId,
  });
}

function snapshot(
  draftScope: ExamDraftScope,
  physicalExamId: string,
  localRevision: number,
  data: unknown = { title: 'Draft' },
): ExamDraftSnapshot {
  return {
    scope: draftScope,
    physicalExamId,
    baseVersion: null,
    localRevision,
    updatedAt: Date.now(),
    data,
  };
}

function operation(
  draftScope: ExamDraftScope,
  physicalExamId: string,
  sequence: number,
  entityId: string,
  idSuffix = '',
): ExamDraftOperation {
  return {
    id: `op-${idSuffix}${examDraftScopeKey(draftScope)}-${sequence}`,
    scope: draftScope,
    physicalExamId,
    entityId,
    kind: 'updateQuestion',
    payload: { title: 'Q' },
    sequence,
    createdAt: Date.now(),
    attempts: 0,
    nextAttemptAt: 0,
    status: 'pending',
  };
}

async function resetDb(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(EXAM_DRAFT_DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

async function seedLegacyV1Draft(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(EXAM_DRAFT_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('drafts')) {
        db.createObjectStore('drafts', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('operations')) {
        const ops = db.createObjectStore('operations', { keyPath: 'id' });
        ops.createIndex('scopeKey', 'scopeKey', { unique: false });
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const key = JSON.stringify(['user-1', 'phys-legacy', 'live']);
      const tx = db.transaction('drafts', 'readwrite');
      tx.objectStore('drafts').put({
        key,
        scope: { userId: 'user-1', examId: 'phys-legacy', revisionId: 'live' },
        baseVersion: null,
        localRevision: 1,
        updatedAt: 1,
        data: { legacy: true },
      });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
  });
}

describe('ExamDraftStorage', () => {
  beforeEach(async () => {
    await resetDb();
  });

  it('saveChange stores snapshot and operation atomically', async () => {
    const storage = new ExamDraftStorage();
    const s = scope(EXAM_DRAFT_REVISION_LIVE);
    await storage.saveChange(
      snapshot(s, 'phys-1', 1),
      operation(s, 'phys-1', 1, 'q-1'),
    );
    const draft = await storage.readDraft(s);
    expect(draft?.physicalExamId).toBe('phys-1');
    expect(draft?.data).toEqual({ title: 'Draft' });
    const ops = await storage.listOperations(s);
    expect(ops).toHaveLength(1);
    expect(ops[0].physicalExamId).toBe('phys-1');
  });

  it('transitionRevision moves draft when revisionId and physicalExamId change', async () => {
    const storage = new ExamDraftStorage();
    const source = scope(EXAM_DRAFT_REVISION_LIVE);
    const target = scope('ws-draft-99');
    await storage.saveChange(
      snapshot(source, 'phys-live', 1),
      operation(source, 'phys-live', 1, 'q-1'),
    );
    const result = await storage.transitionRevision(source, target, {
      physicalExamId: 'phys-draft',
    });
    expect(result).toBe('moved');
    expect(await storage.readDraft(source)).toBeNull();
    const moved = await storage.readDraft(target);
    expect(moved?.physicalExamId).toBe('phys-draft');
    expect(moved?.data).toEqual({ title: 'Draft' });
    const ops = await storage.listOperations(target);
    expect(ops[0].physicalExamId).toBe('phys-draft');
    expect(ops[0].entityId).toBe('q-1');
  });

  it('transitionRevision rejects conflicting target draft', async () => {
    const storage = new ExamDraftStorage();
    const source = scope(EXAM_DRAFT_REVISION_LIVE);
    const target = scope('ws-other');
    await storage.saveChange(
      snapshot(source, 'phys-1', 1),
      operation(source, 'phys-1', 1, 'q-1'),
    );
    await storage.saveChange(
      snapshot(target, 'phys-2', 1, { title: 'Other' }),
      operation(target, 'phys-2', 1, 'q-2'),
    );
    await expect(
      storage.transitionRevision(source, target, { physicalExamId: 'phys-3' }),
    ).rejects.toThrow(/Target revision already has a local draft/);
  });

  it('transitionRevision is idempotent (already-moved)', async () => {
    const storage = new ExamDraftStorage();
    const source = scope(EXAM_DRAFT_REVISION_LIVE);
    const target = scope('ws-repeat');
    await storage.saveChange(
      snapshot(source, 'phys-1', 1),
      operation(source, 'phys-1', 1, 'q-1'),
    );
    expect(
      await storage.transitionRevision(source, target, { physicalExamId: 'phys-2' }),
    ).toBe('moved');
    expect(
      await storage.transitionRevision(source, target, { physicalExamId: 'phys-2' }),
    ).toBe('already-moved');
  });

  it('requires same logicalExamId across transition', async () => {
    const storage = new ExamDraftStorage();
    const source = scope(EXAM_DRAFT_REVISION_LIVE, 'logical-a');
    const target = buildExamDraftScope({
      userId: 'user-1',
      logicalExamId: 'logical-b',
      revisionId: 'ws-1',
    });
    await storage.saveChange(
      snapshot(source, 'phys-1', 1),
      operation(source, 'phys-1', 1, 'q-1'),
    );
    await expect(
      storage.transitionRevision(source, target, { physicalExamId: 'phys-2' }),
    ).rejects.toThrow(/logical exam/);
  });

  it('concurrent transitions cannot leave a partial move', async () => {
    const storage = new ExamDraftStorage();
    const source = scope(EXAM_DRAFT_REVISION_LIVE);
    const targetA = scope('ws-a');
    const targetB = scope('ws-b');
    await storage.saveChange(
      snapshot(source, 'phys-live', 1, { title: 'Concurrent' }),
      operation(source, 'phys-live', 1, 'q-1'),
    );

    const [resultA, resultB] = await Promise.allSettled([
      storage.transitionRevision(source, targetA, { physicalExamId: 'phys-a' }),
      storage.transitionRevision(source, targetB, { physicalExamId: 'phys-b' }),
    ]);

    const successes = [resultA, resultB].filter(
      (result) => result.status === 'fulfilled' && result.value === 'moved',
    );
    expect(successes.length).toBe(1);

    const sourceAfter = await storage.readDraft(source);
    const draftA = await storage.readDraft(targetA);
    const draftB = await storage.readDraft(targetB);
    const movedTargets = [draftA, draftB].filter(Boolean);
    expect(sourceAfter).toBeNull();
    expect(movedTargets.length).toBe(1);
    expect(movedTargets[0]?.data).toEqual({ title: 'Concurrent' });
    const opsA = await storage.listOperations(targetA);
    const opsB = await storage.listOperations(targetB);
    expect(opsA.length + opsB.length).toBe(1);
  });

  it('aborts transition when destination add would conflict (source preserved)', async () => {
    const storage = new ExamDraftStorage();
    const source = scope(EXAM_DRAFT_REVISION_LIVE);
    const target = scope('ws-conflict-add');
    await storage.saveChange(
      snapshot(source, 'phys-1', 1),
      operation(source, 'phys-1', 1, 'q-1'),
    );

    await storage.saveChange(
      snapshot(target, 'phys-2', 1, { title: 'Occupied' }),
      operation(target, 'phys-2', 1, 'q-2'),
    );

    await expect(
      storage.transitionRevision(source, target, { physicalExamId: 'phys-3' }),
    ).rejects.toThrow(/Target revision already has a local draft/);

    const sourceDraft = await storage.readDraft(source);
    expect(sourceDraft?.physicalExamId).toBe('phys-1');
    expect(await storage.listOperations(source)).toHaveLength(1);
    expect((await storage.readDraft(target))?.data).toEqual({ title: 'Occupied' });
  });

  it('preserves and hydrates legacy v1 drafts after upgrade', async () => {
    await seedLegacyV1Draft();
    const storage = new ExamDraftStorage();
    const modernScope = buildExamDraftScope({
      userId: 'user-1',
      logicalExamId: 'phys-legacy',
      revisionId: 'live',
    });
    const draft = await storage.readDraft(modernScope);
    expect(draft).not.toBeNull();
    expect(draft?.physicalExamId).toBe('phys-legacy');
    expect(draft?.data).toEqual({ legacy: true });
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(EXAM_DRAFT_DB_NAME, EXAM_DRAFT_DB_VERSION);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    expect(db.version).toBe(EXAM_DRAFT_DB_VERSION);
    db.close();
  });
});