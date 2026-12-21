import type { ExamDraftOperation, ExamDraftStorage } from './exam-draft-storage';
import { deriveExamDraftSaveStatus, type ExamBuilderDraftSaveStatus } from './exam-draft-save-status';
import { tryAcquireCoursePublishLock } from './exam-draft-publish-lock';
import type { CourseExamDraftTarget } from './exam-draft-course-exams';

export type ExamDraftPublicationBlockReason =
  | 'offline'
  | 'pending_sync'
  | 'failed'
  | 'conflict'
  | 'revision_mismatch'
  | 'concurrent_publication'
  | 'timeout';

export type ExamDraftScopePublicationResult =
  | { ok: true; physicalExamId: string }
  | {
      ok: false;
      reason: ExamDraftPublicationBlockReason;
      message: string;
    };

export type ExamDraftPublicationResult =
  | { ok: true }
  | {
      ok: false;
      reason: ExamDraftPublicationBlockReason;
      message: string;
      logicalExamId?: string;
    };

export type ExamDraftPublicationIntent = 'publish' | 'discard';

export type ExamDraftPublicationCheckpoint = {
  ok: boolean;
  revisionId: string;
  message?: string;
};

export type ExamDraftPublicationParticipant = {
  /** Stable key for logging / error messages */
  logicalExamId: string;
  /** Push form state that has not been enqueued yet (e.g. debounced dashboard meta). */
  flushLocalEditsToQueue?: () => Promise<void>;
  /** Cancel debounced replay, drain IndexedDB writes, and sync pending operations. */
  syncScopeForPublication: () => Promise<ExamDraftScopePublicationResult>;
};

export type ExamDraftPublicationContext = {
  userId: string;
  courseId: string;
  revisionId: string;
  intent: ExamDraftPublicationIntent;
  courseLogicalExamIds: string[];
  examLabels: CourseExamDraftTarget[];
  storage: ExamDraftStorage;
  verifyCheckpoint: () => Promise<ExamDraftPublicationCheckpoint>;
  syncUnmountedScopes?: () => Promise<ExamDraftPublicationResult | null>;
};

const POLL_MS = 40;
const MAX_SYNC_ROUNDS = 25;
const MAX_WAIT_MS = 30_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitUntil(
  predicate: () => boolean,
  timeoutMs: number,
  pollMs = POLL_MS,
): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return true;
    await sleep(pollMs);
  }
  return predicate();
}

export function classifyRemainingOperations(
  remaining: ExamDraftOperation[],
  browserOffline: boolean,
  debouncedReplayScheduled: boolean,
  persistInFlight: boolean,
  replayInFlight: boolean,
): {
  status: ExamBuilderDraftSaveStatus;
  blocked: ExamDraftPublicationBlockReason | null;
  message: string | null;
} {
  const status = deriveExamDraftSaveStatus({
    remainingOps: remaining,
    debouncedReplayScheduled,
    persistInFlight,
    replayInFlight,
    browserOffline,
  });

  if (browserOffline && remaining.length > 0) {
    return {
      status,
      blocked: 'offline',
      message: 'Exam changes are stored offline. Reconnect before publishing.',
    };
  }
  if (status === 'conflict') {
    return {
      status,
      blocked: 'conflict',
      message: 'Some exam edits conflict with the server. Resolve them before publishing.',
    };
  }
  if (status === 'failed') {
    return {
      status,
      blocked: 'failed',
      message: 'Some exam edits failed to sync. Retry or discard before publishing.',
    };
  }
  if (status === 'stuck') {
    return {
      status,
      blocked: 'pending_sync',
      message:
        'Some exam edits are still syncing. Try retrying synchronization before publishing.',
    };
  }
  if (status === 'saved') {
    return { status, blocked: null, message: null };
  }
  if (status === 'editing' && remaining.length > 0) {
    return {
      status,
      blocked: 'pending_sync',
      message:
        'Your changes are stored on this device and are still being sent online. Wait a few seconds, then try Save exam again.',
    };
  }
  return {
    status,
    blocked: 'pending_sync',
    message: 'Exam edits are still syncing. Wait a moment and try again.',
  };
}

export async function syncExamDraftScopeForPublication(input: {
  browserOffline: boolean;
  debouncedReplayScheduled: boolean;
  persistInFlight: () => boolean;
  replayInFlight: () => boolean;
  clearDebouncedReplay: () => void;
  flushReplay: () => Promise<void>;
  listOperations: () => Promise<ExamDraftOperation[]>;
  physicalExamId: string;
  expectedPhysicalExamId: string;
}): Promise<ExamDraftScopePublicationResult> {
  const {
    browserOffline,
    persistInFlight,
    replayInFlight,
    clearDebouncedReplay,
    flushReplay,
    listOperations,
    physicalExamId,
    expectedPhysicalExamId,
  } = input;

  let debouncedReplayScheduled = input.debouncedReplayScheduled;

  if (browserOffline) {
    const remaining = await listOperations();
    if (remaining.length > 0) {
      return {
        ok: false,
        reason: 'offline',
        message: 'Exam changes are stored offline. Reconnect before publishing.',
      };
    }
    return { ok: true, physicalExamId };
  }

  clearDebouncedReplay();
  debouncedReplayScheduled = false;

  const idle = await waitUntil(() => !persistInFlight(), MAX_WAIT_MS);
  if (!idle) {
    return {
      ok: false,
      reason: 'timeout',
      message: 'Timed out waiting for local exam saves to finish.',
    };
  }

  const started = Date.now();
  for (let round = 0; round < MAX_SYNC_ROUNDS; round += 1) {
    if (Date.now() - started > MAX_WAIT_MS) {
      return {
        ok: false,
        reason: 'timeout',
        message: 'Timed out waiting for exam edits to sync.',
      };
    }

    await waitUntil(() => !replayInFlight(), MAX_WAIT_MS);
    await flushReplay();
    await waitUntil(() => !replayInFlight(), MAX_WAIT_MS);

    const remaining = await listOperations();
    const persistBusy = persistInFlight();
    const replayBusy = replayInFlight();

    if (remaining.length === 0 && !persistBusy && !replayBusy) {
      if (physicalExamId !== expectedPhysicalExamId) {
        return {
          ok: false,
          reason: 'revision_mismatch',
          message: 'The exam on screen no longer matches this draft workspace.',
        };
      }
      return { ok: true, physicalExamId };
    }

    const classification = classifyRemainingOperations(
      remaining,
      browserOffline,
      debouncedReplayScheduled,
      persistBusy,
      replayBusy,
    );

    if (classification.blocked === 'offline' || classification.blocked === 'conflict' || classification.blocked === 'failed') {
      return {
        ok: false,
        reason: classification.blocked,
        message: classification.message ?? 'Cannot publish exam drafts.',
      };
    }
    if (classification.status === 'saved') {
      if (physicalExamId !== expectedPhysicalExamId) {
        return {
          ok: false,
          reason: 'revision_mismatch',
          message: 'The exam on screen no longer matches this draft workspace.',
        };
      }
      return { ok: true, physicalExamId };
    }
  }

  return {
    ok: false,
    reason: 'pending_sync',
    message: 'Exam edits are still syncing. Wait a moment and try again.',
  };
}

/**
 * Coordinates exam draft sync across every mounted exam editor before course revision publish/submit.
 */
export class ExamDraftPublicationCoordinator {
  private participants = new Map<string, ExamDraftPublicationParticipant>();
  private inFlight: Promise<ExamDraftPublicationResult> | null = null;

  register(participant: ExamDraftPublicationParticipant): () => void {
    this.participants.set(participant.logicalExamId, participant);
    return () => {
      this.participants.delete(participant.logicalExamId);
    };
  }

  getMountedLogicalExamIds(): string[] {
    return Array.from(this.participants.keys());
  }

  async prepareForPublication(
    context: ExamDraftPublicationContext,
  ): Promise<ExamDraftPublicationResult> {
    if (this.inFlight) {
      return {
        ok: false,
        reason: 'concurrent_publication',
        message: 'Another publish or submit is already in progress.',
      };
    }

    const tabLock = tryAcquireCoursePublishLock(context.userId, context.courseId);
    if (!tabLock) {
      return {
        ok: false,
        reason: 'concurrent_publication',
        message:
          'Another tab is publishing or updating this course. Finish or close that tab and try again.',
      };
    }

    this.inFlight = this.runPrepare(context);
    try {
      return await this.inFlight;
    } finally {
      this.inFlight = null;
      tabLock.release();
    }
  }

  private async runPrepare(
    context: ExamDraftPublicationContext,
  ): Promise<ExamDraftPublicationResult> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        ok: false,
        reason: 'offline',
        message: 'You are offline. Reconnect before publishing.',
      };
    }

    const revisionBefore = await context.verifyCheckpoint();
    if (!revisionBefore.ok || revisionBefore.revisionId !== context.revisionId) {
      return {
        ok: false,
        reason: 'revision_mismatch',
        message: revisionBefore.message ?? 'The course revision changed. Refresh and try again.',
      };
    }

    const courseExamIds = new Set(context.courseLogicalExamIds);

    for (const participant of Array.from(this.participants.values())) {
      if (courseExamIds.size > 0 && !courseExamIds.has(participant.logicalExamId)) {
        continue;
      }
      if (participant.flushLocalEditsToQueue) {
        await participant.flushLocalEditsToQueue();
      }
      const scopeResult = await participant.syncScopeForPublication();
      if (!scopeResult.ok) {
        return {
          ok: false,
          reason: scopeResult.reason,
          message: scopeResult.message,
          logicalExamId: participant.logicalExamId,
        };
      }
    }

    const unmountedBlock = context.syncUnmountedScopes
      ? await context.syncUnmountedScopes()
      : null;
    if (unmountedBlock && !unmountedBlock.ok) {
      return unmountedBlock;
    }

    const revisionAfter = await context.verifyCheckpoint();
    if (!revisionAfter.ok || revisionAfter.revisionId !== context.revisionId) {
      return {
        ok: false,
        reason: 'revision_mismatch',
        message: revisionAfter.message ?? 'The course revision changed during sync. Refresh and try again.',
      };
    }

    const allowed = new Set(context.courseLogicalExamIds);
    const strayPending = (
      await context.storage.listOperationsForUserRevision(context.userId, context.revisionId)
    ).filter((operation) => allowed.has(operation.scope.logicalExamId));
    if (strayPending.length > 0) {
      const blocked = classifyRemainingOperations(
        strayPending,
        typeof navigator !== 'undefined' && !navigator.onLine,
        false,
        false,
        false,
      );
      if (blocked.blocked) {
        const logicalExamId = strayPending[0]!.scope.logicalExamId;
        const label = context.examLabels.find((entry) => entry.logicalExamId === logicalExamId);
        const labelHint = label
          ? `Exam "${label.moduleTitle ? `${label.title} (${label.moduleTitle})` : label.title}" still has pending changes.`
          : 'An exam in this course still has pending changes.';
        return {
          ok: false,
          reason: blocked.blocked,
          message: blocked.message ?? labelHint,
          logicalExamId,
        };
      }
    }

    return { ok: true };
  }
}

export const examDraftPublicationCoordinator = new ExamDraftPublicationCoordinator();