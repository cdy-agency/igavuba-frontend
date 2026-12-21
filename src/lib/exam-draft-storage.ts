'use client';

import { normalizeOperationPayloadEpoch } from './exam-draft-payload';

import {
  type ExamDraftScope,
  type LegacyExamDraftScopeV1,
  examDraftScopeKey,
  normalizeExamDraftScope,
} from './exam-draft-scope';
import type { ExamQuestionOperationIdentity } from './exam-draft-question-identity';

/** Durable storage for instructor drafts. Separate DB from learner attempt autosave. */
export const EXAM_DRAFT_REVISION_CONFLICT_MESSAGE =
  'Local exam draft changed; reload before writing';

export function isExamDraftRevisionConflict(error: unknown): boolean {
  return (
    error instanceof Error && error.message === EXAM_DRAFT_REVISION_CONFLICT_MESSAGE
  );
}

export const EXAM_DRAFT_DB_NAME = 'lms-instructor-exam-drafts';
export const EXAM_DRAFT_DB_VERSION = 2;
export const EXAM_DRAFT_SCHEMA_VERSION = 2;

const DRAFTS = 'drafts';
const OPERATIONS = 'operations';

export interface ExamDraftSnapshot {
  scope: ExamDraftScope;
  /** Physical exam row used for API routes at the time of this snapshot. */
  physicalExamId: string;
  baseVersion: number | null;
  /** Monotonic within the local draft scope; distinct from a server version. */
  localRevision: number;
  updatedAt: number;
  data: unknown;
}

export interface ExamDraftOperation {
  id: string;
  scope: ExamDraftScope;
  /** Physical exam row to use for API routes when replaying this operation. */
  physicalExamId: string;
  entityId: string;
  kind: string;
  payload: unknown;
  questionIdentity?: ExamQuestionOperationIdentity;
  sequence: number;
  createdAt: number;
  attempts: number;
  nextAttemptAt: number;
  status: 'pending' | 'failed' | 'conflict';
  error?: string;
  /** Set when an operation first defers waiting on another queued change or mapping. */
  dependencyWaitSince?: number;
  /** Monotonic counter bumped when coalescing mutates payload; starts at 1. */
  payloadEpoch?: number;
  /** When set, matches payloadEpoch of the payload currently being replayed over HTTP. */
  inFlightEpoch?: number | null;
}

export interface ExamDraftTransitionContext {
  /** New physical exam id after revision clone / draft workspace creation. */
  physicalExamId: string;
}

interface StoredSnapshot extends ExamDraftSnapshot {
  key: string;
  schemaVersion?: number;
  transferredFrom?: string;
}

interface StoredOperation extends ExamDraftOperation {
  scopeKey: string;
  schemaVersion?: number;
}

function scopeKey(scope: ExamDraftScope | LegacyExamDraftScopeV1): string {
  return examDraftScopeKey(scope);
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Draft transaction failed'));
  });
}

function hydrateSnapshot(stored: StoredSnapshot): ExamDraftSnapshot {
  const scope = normalizeExamDraftScope(stored.scope);
  const physicalExamId =
    stored.physicalExamId ??
    (isLegacyScope(stored.scope) ? stored.scope.examId : scope.logicalExamId);
  return {
    scope,
    physicalExamId,
    baseVersion: stored.baseVersion,
    localRevision: stored.localRevision,
    updatedAt: stored.updatedAt,
    data: stored.data,
  };
}

function isLegacyScope(
  scope: ExamDraftScope | LegacyExamDraftScopeV1,
): scope is LegacyExamDraftScopeV1 {
  return 'examId' in scope && !('logicalExamId' in scope);
}

function hydrateOperation(stored: StoredOperation): ExamDraftOperation {
  const scope = normalizeExamDraftScope(stored.scope);
  const physicalExamId =
    stored.physicalExamId ??
    (isLegacyScope(stored.scope) ? stored.scope.examId : scope.logicalExamId);
  const { scopeKey: _scopeKey, schemaVersion: _schema, ...operation } = stored;
  return {
    ...operation,
    scope,
    physicalExamId,
  };
}

async function migrateLegacyDraftRecords(db: IDBDatabase): Promise<void> {
  const tx = db.transaction([DRAFTS, OPERATIONS], 'readwrite');
  const done = transactionDone(tx);
  const draftStore = tx.objectStore(DRAFTS);
  const opStore = tx.objectStore(OPERATIONS);

  const allDrafts = await requestResult<StoredSnapshot[]>(draftStore.getAll());
  for (const draft of allDrafts) {
    if (draft.schemaVersion === EXAM_DRAFT_SCHEMA_VERSION && draft.physicalExamId) {
      continue;
    }
    const scope = normalizeExamDraftScope(draft.scope);
    const physicalExamId = draft.physicalExamId ?? scope.logicalExamId;
    draftStore.put({
      ...draft,
      scope,
      physicalExamId,
      schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
      key: scopeKey(scope),
    } satisfies StoredSnapshot);
  }

  const allOps = await requestResult<StoredOperation[]>(opStore.getAll());
  for (const operation of allOps) {
    if (operation.schemaVersion === EXAM_DRAFT_SCHEMA_VERSION && operation.physicalExamId) {
      continue;
    }
    const scope = normalizeExamDraftScope(operation.scope);
    const physicalExamId = operation.physicalExamId ?? scope.logicalExamId;
    opStore.put({
      ...operation,
      scope,
      physicalExamId,
      scopeKey: scopeKey(scope),
      schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
    } satisfies StoredOperation);
  }

  await done;
}

export class ExamDraftStorage {
  private database: Promise<IDBDatabase> | null = null;
  private migrationPromise: Promise<void> | null = null;

  private open(): Promise<IDBDatabase> {
    if (this.database) return this.database;
    this.database = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB is not available in this browser'));
        return;
      }
      const request = indexedDB.open(EXAM_DRAFT_DB_NAME, EXAM_DRAFT_DB_VERSION);
      let upgraded = false;
      request.onupgradeneeded = (event) => {
        upgraded = true;
        const db = request.result;
        if (!db.objectStoreNames.contains(DRAFTS)) {
          db.createObjectStore(DRAFTS, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(OPERATIONS)) {
          const operations = db.createObjectStore(OPERATIONS, { keyPath: 'id' });
          operations.createIndex('scopeKey', 'scopeKey', { unique: false });
        }
        const oldVersion = event.oldVersion;
        if (oldVersion > 0 && oldVersion < EXAM_DRAFT_DB_VERSION) {
          // Records preserved in place; migrateLegacyDraftRecords runs after open.
        }
      };
      request.onerror = () => reject(request.error ?? new Error('Unable to open draft storage'));
      request.onblocked = () => reject(new Error('Draft storage upgrade is blocked by another tab'));
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          this.database = null;
          this.migrationPromise = null;
        };
        if (upgraded) {
          this.migrationPromise = migrateLegacyDraftRecords(db);
        }
        resolve(db);
      };
    }).catch((error: unknown) => {
      this.database = null;
      throw error;
    });
    return this.database;
  }

  private async ready(): Promise<IDBDatabase> {
    const db = await this.open();
    if (this.migrationPromise) {
      await this.migrationPromise;
    }
    return db;
  }

  async readDraft(scope: ExamDraftScope): Promise<ExamDraftSnapshot | null> {
    const db = await this.ready();
    const tx = db.transaction(DRAFTS, 'readonly');
    const result = await requestResult<StoredSnapshot | undefined>(
      tx.objectStore(DRAFTS).get(scopeKey(scope)),
    );
    return result ? hydrateSnapshot(result) : null;
  }

  /**
   * Updates an existing pending operation payload (coalesced autosave) and bumps draft revision.
   * Does not add a new operation row.
   */
  async saveCoalescedOperationUpdate(
    snapshot: ExamDraftSnapshot,
    operation: ExamDraftOperation,
  ): Promise<void> {
    const key = scopeKey(snapshot.scope);
    if (scopeKey(operation.scope) !== key) {
      throw new Error('Draft and operation scopes do not match');
    }
    if (!snapshot.physicalExamId?.trim() || !operation.physicalExamId?.trim()) {
      throw new Error('physicalExamId is required on snapshot and operation');
    }
    if (
      !Number.isSafeInteger(snapshot.localRevision) ||
      snapshot.localRevision < 1
    ) {
      throw new Error('Draft revision must be a positive integer');
    }

    const db = await this.ready();
    const tx = db.transaction([DRAFTS, OPERATIONS], 'readwrite');
    const done = transactionDone(tx);
    const drafts = tx.objectStore(DRAFTS);
    const operations = tx.objectStore(OPERATIONS);
    const current = await requestResult<StoredSnapshot | undefined>(drafts.get(key));
    if (snapshot.localRevision !== (current?.localRevision ?? 0) + 1) {
      tx.abort();
      await done.catch(() => undefined);
      throw new Error(EXAM_DRAFT_REVISION_CONFLICT_MESSAGE);
    }
    const storedOp = await requestResult<StoredOperation | undefined>(operations.get(operation.id));
    if (!storedOp || storedOp.scopeKey !== key) {
      tx.abort();
      await done.catch(() => undefined);
      throw new Error('Cannot coalesce into a missing operation');
    }
    if (storedOp.inFlightEpoch != null) {
      tx.abort();
      await done.catch(() => undefined);
      throw new Error('Cannot coalesce into an in-flight operation');
    }
    const nextEpoch = normalizeOperationPayloadEpoch(storedOp) + 1;
    drafts.put({
      ...snapshot,
      key,
      schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
      transferredFrom: current?.transferredFrom,
    } satisfies StoredSnapshot);
    operations.put({
      ...operation,
      payloadEpoch: nextEpoch,
      inFlightEpoch: storedOp.inFlightEpoch ?? null,
      scopeKey: key,
      schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
    } satisfies StoredOperation);
    await done;
  }

  async saveChange(snapshot: ExamDraftSnapshot, operation: ExamDraftOperation): Promise<void> {
    const key = scopeKey(snapshot.scope);
    if (scopeKey(operation.scope) !== key) {
      throw new Error('Draft and operation scopes do not match');
    }
    if (!snapshot.physicalExamId?.trim() || !operation.physicalExamId?.trim()) {
      throw new Error('physicalExamId is required on snapshot and operation');
    }
    if (!operation.id || !operation.entityId || !operation.kind) {
      throw new Error('Operation identity is required');
    }
    if (
      !Number.isSafeInteger(snapshot.localRevision) ||
      snapshot.localRevision < 1 ||
      operation.sequence !== snapshot.localRevision
    ) {
      throw new Error('Draft and operation require the same positive local revision');
    }

    const db = await this.ready();
    const tx = db.transaction([DRAFTS, OPERATIONS], 'readwrite');
    const done = transactionDone(tx);
    const drafts = tx.objectStore(DRAFTS);
    const current = await requestResult<StoredSnapshot | undefined>(drafts.get(key));
    if (snapshot.localRevision !== (current?.localRevision ?? 0) + 1) {
      tx.abort();
      await done.catch(() => undefined);
      throw new Error(EXAM_DRAFT_REVISION_CONFLICT_MESSAGE);
    }
    drafts.put({
      ...snapshot,
      key,
      schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
      transferredFrom: current?.transferredFrom,
    } satisfies StoredSnapshot);
    tx.objectStore(OPERATIONS).add({
      ...operation,
      payloadEpoch: normalizeOperationPayloadEpoch(operation),
      inFlightEpoch: null,
      scopeKey: key,
      schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
    } satisfies StoredOperation);
    await done;
  }

  async claimOperationForReplay(
    scope: ExamDraftScope,
    operationId: string,
  ): Promise<
    | {
        ok: true;
        operation: ExamDraftOperation;
        claimedPayload: unknown;
        claimedEpoch: number;
      }
    | { ok: false; reason: 'missing' | 'not_pending' | 'in_flight' | 'scope_mismatch' }
  > {
    const db = await this.ready();
    const key = scopeKey(scope);
    const tx = db.transaction(OPERATIONS, 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore(OPERATIONS);
    const stored = await requestResult<StoredOperation | undefined>(store.get(operationId));
    if (!stored || stored.scopeKey !== key) {
      tx.abort();
      await done.catch(() => undefined);
      return { ok: false, reason: stored ? 'scope_mismatch' : 'missing' };
    }
    const operation = hydrateOperation(stored);
    if (operation.status !== 'pending') {
      tx.abort();
      await done.catch(() => undefined);
      return { ok: false, reason: 'not_pending' };
    }
    if (operation.inFlightEpoch != null) {
      tx.abort();
      await done.catch(() => undefined);
      return { ok: false, reason: 'in_flight' };
    }
    const claimedEpoch = normalizeOperationPayloadEpoch(operation);
    const claimed: ExamDraftOperation = {
      ...operation,
      inFlightEpoch: claimedEpoch,
    };
    store.put({
      ...claimed,
      scopeKey: key,
      schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
    } satisfies StoredOperation);
    await done;
    return {
      ok: true,
      operation: claimed,
      claimedPayload: operation.payload,
      claimedEpoch,
    };
  }

  async releaseOperationReplayClaim(
    scope: ExamDraftScope,
    operationId: string,
    claimedEpoch: number,
  ): Promise<void> {
    const db = await this.ready();
    const key = scopeKey(scope);
    const tx = db.transaction(OPERATIONS, 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore(OPERATIONS);
    const stored = await requestResult<StoredOperation | undefined>(store.get(operationId));
    if (!stored || stored.scopeKey !== key) {
      await done;
      return;
    }
    if (stored.inFlightEpoch !== claimedEpoch) {
      await done;
      return;
    }
    store.put({
      ...hydrateOperation(stored),
      inFlightEpoch: null,
      scopeKey: key,
      schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
    } satisfies StoredOperation);
    await done;
  }

  async acknowledgeOperationIfClaimMatches(
    scope: ExamDraftScope,
    operationId: string,
    claimedEpoch: number,
  ): Promise<'deleted' | 'stale'> {
    const db = await this.ready();
    const key = scopeKey(scope);
    const tx = db.transaction(OPERATIONS, 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore(OPERATIONS);
    const stored = await requestResult<StoredOperation | undefined>(store.get(operationId));
    if (!stored || stored.scopeKey !== key) {
      await done;
      return 'stale';
    }
    const epoch = normalizeOperationPayloadEpoch(stored);
    if (stored.inFlightEpoch !== claimedEpoch || epoch !== claimedEpoch) {
      if (stored.inFlightEpoch === claimedEpoch) {
        store.put({
          ...hydrateOperation(stored),
          inFlightEpoch: null,
          scopeKey: key,
          schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
        } satisfies StoredOperation);
      }
      await done;
      return 'stale';
    }
    store.delete(operationId);
    await done;
    return 'deleted';
  }

  async listOperations(scope: ExamDraftScope): Promise<ExamDraftOperation[]> {
    const db = await this.ready();
    const tx = db.transaction(OPERATIONS, 'readonly');
    const records = await requestResult<StoredOperation[]>(
      tx.objectStore(OPERATIONS).index('scopeKey').getAll(scopeKey(scope)),
    );
    return records
      .sort((a, b) => a.sequence - b.sequence || a.createdAt - b.createdAt)
      .map((record) => hydrateOperation(record));
  }

  /** Pending operations across every exam draft in a revision workspace (any logical exam). */
  async listOperationsForUserRevision(
    userId: string,
    revisionId: string,
  ): Promise<ExamDraftOperation[]> {
    const db = await this.ready();
    const tx = db.transaction(OPERATIONS, 'readonly');
    const records = await requestResult<StoredOperation[]>(tx.objectStore(OPERATIONS).getAll());
    return records
      .map((record) => hydrateOperation(record))
      .filter(
        (operation) =>
          operation.scope.userId === userId && operation.scope.revisionId === revisionId,
      )
      .sort((a, b) => a.sequence - b.sequence || a.createdAt - b.createdAt);
  }

  /**
   * Move draft + pending operations when revisionId and/or physicalExamId change.
   * Same userId and logicalExamId required. Idempotent when already completed.
   */
  async transitionRevision(
    source: ExamDraftScope,
    target: ExamDraftScope,
    context: ExamDraftTransitionContext,
  ): Promise<'moved' | 'already-moved'> {
    const sourceKey = scopeKey(source);
    const targetKey = scopeKey(target);
    if (source.userId !== target.userId || source.logicalExamId !== target.logicalExamId) {
      throw new Error('Revision transitions must stay within the same user and logical exam');
    }
    if (sourceKey === targetKey) {
      throw new Error('Source and target revision scopes must differ');
    }
    if (!context.physicalExamId?.trim()) {
      throw new Error('physicalExamId is required for revision transition');
    }

    const db = await this.ready();
    const tx = db.transaction([DRAFTS, OPERATIONS], 'readwrite');
    const done = transactionDone(tx);
    const drafts = tx.objectStore(DRAFTS);
    const operations = tx.objectStore(OPERATIONS);

    const [sourceDraft, targetDraft, pending] = await Promise.all([
      requestResult<StoredSnapshot | undefined>(drafts.get(sourceKey)),
      requestResult<StoredSnapshot | undefined>(drafts.get(targetKey)),
      requestResult<StoredOperation[]>(operations.index('scopeKey').getAll(sourceKey)),
    ]);

    if (!sourceDraft && targetDraft?.transferredFrom === sourceKey) {
      await done;
      return 'already-moved';
    }
    if (!sourceDraft) {
      tx.abort();
      await done;
      throw new Error('Source draft not found');
    }
    if (targetDraft) {
      tx.abort();
      await done;
      throw new Error('Target revision already has a local draft');
    }

    const targetScope = normalizeExamDraftScope(target);
    drafts.add({
      ...sourceDraft,
      key: targetKey,
      scope: targetScope,
      physicalExamId: context.physicalExamId,
      schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
      transferredFrom: sourceKey,
    } satisfies StoredSnapshot);

    for (const operation of pending) {
      operations.put({
        ...operation,
        scope: targetScope,
        scopeKey: targetKey,
        physicalExamId: context.physicalExamId,
        schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
      } satisfies StoredOperation);
    }
    drafts.delete(sourceKey);
    await done;
    return 'moved';
  }

  async updateOperation(operation: ExamDraftOperation): Promise<void> {
    const db = await this.ready();
    const tx = db.transaction(OPERATIONS, 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore(OPERATIONS);
    const current = await requestResult<StoredOperation | undefined>(store.get(operation.id));
    if (!current || current.scopeKey !== scopeKey(operation.scope)) {
      tx.abort();
      await done.catch(() => undefined);
      throw new Error('Operation does not exist in this draft');
    }
    store.put({
      ...operation,
      scopeKey: current.scopeKey,
      schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
    } satisfies StoredOperation);
    await done;
  }

  /** Update snapshot metadata (e.g. client→server id maps) without enqueueing a new operation. */
  async patchDraftSnapshot(
    scope: ExamDraftScope,
    patch: Pick<ExamDraftSnapshot, 'data' | 'physicalExamId'> & { updatedAt?: number },
  ): Promise<void> {
    const db = await this.ready();
    const key = scopeKey(scope);
    const tx = db.transaction(DRAFTS, 'readwrite');
    const done = transactionDone(tx);
    const drafts = tx.objectStore(DRAFTS);
    const current = await requestResult<StoredSnapshot | undefined>(drafts.get(key));
    if (!current) {
      tx.abort();
      await done.catch(() => undefined);
      throw new Error('Draft snapshot not found');
    }
    drafts.put({
      ...current,
      ...patch,
      scope: normalizeExamDraftScope(current.scope),
      key,
      schemaVersion: EXAM_DRAFT_SCHEMA_VERSION,
      updatedAt: patch.updatedAt ?? Date.now(),
    } satisfies StoredSnapshot);
    await done;
  }

  async clearOperationsForScope(scope: ExamDraftScope): Promise<void> {
    const operations = await this.listOperations(scope);
    for (const operation of operations) {
      await this.acknowledgeOperation(scope, operation.id);
    }
  }

  async acknowledgeOperation(scope: ExamDraftScope, operationId: string): Promise<void> {
    const db = await this.ready();
    const tx = db.transaction(OPERATIONS, 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore(OPERATIONS);
    const current = await requestResult<StoredOperation | undefined>(store.get(operationId));
    if (current && current.scopeKey !== scopeKey(scope)) {
      tx.abort();
      await done.catch(() => undefined);
      throw new Error('Operation belongs to another draft');
    }
    if (current) store.delete(operationId);
    await done;
  }

}

export type { ExamDraftScope, LegacyExamDraftScopeV1 };