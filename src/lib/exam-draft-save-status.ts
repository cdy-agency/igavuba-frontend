import type { ExamDraftOperation } from './exam-draft-storage';
import { isWaitingOnDependencyOperation } from './exam-draft-replay-errors';
import { hasStuckDependencyOperations } from './exam-draft-replay-scheduler';

export type ExamBuilderDraftSaveStatus =
  | 'editing'
  | 'saving'
  | 'saved'
  | 'offline'
  | 'reconnecting'
  | 'failed'
  | 'conflict'
  | 'stuck';

export interface ExamDraftSaveStatusInput {
  remainingOps: ExamDraftOperation[];
  debouncedReplayScheduled: boolean;
  persistInFlight: boolean;
  replayInFlight: boolean;
  browserOffline: boolean;
  now?: number;
}

/**
 * Derives instructor-facing save status. "saved" requires no pending work and no in-flight/local timers.
 */
export function deriveExamDraftSaveStatus(input: ExamDraftSaveStatusInput): ExamBuilderDraftSaveStatus {
  const {
    remainingOps,
    debouncedReplayScheduled,
    persistInFlight,
    replayInFlight,
    browserOffline,
  } = input;
  const now = input.now ?? Date.now();

  if (browserOffline && remainingOps.length > 0) {
    return 'offline';
  }
  if (replayInFlight) {
    return 'saving';
  }
  if (persistInFlight || debouncedReplayScheduled) {
    return 'editing';
  }
  const integrityConflicts = remainingOps.filter((op) => op.status === 'conflict');
  if (integrityConflicts.length > 0) {
    return 'conflict';
  }
  if (remainingOps.some((op) => op.status === 'failed')) {
    return 'failed';
  }
  if (remainingOps.length === 0) {
    return 'saved';
  }

  if (hasStuckDependencyOperations(remainingOps, now)) {
    return 'stuck';
  }

  if (remainingOps.some((op) => isWaitingOnDependencyOperation(op))) {
    return replayInFlight ? 'saving' : 'editing';
  }

  const pendingOps = remainingOps.filter((op) => op.status === 'pending');
  const waitingBackoff = pendingOps.some((op) => op.nextAttemptAt > now);
  const actionablePending = pendingOps.filter((op) => op.nextAttemptAt <= now);

  // Queued changes are saved on-device; show "Saving" only while actively syncing or persisting.
  if (actionablePending.length > 0) {
    return replayInFlight || persistInFlight ? 'saving' : 'editing';
  }
  if (waitingBackoff) {
    return 'reconnecting';
  }
  return 'saved';
}

export function examDraftSaveStatusLabel(status: ExamBuilderDraftSaveStatus): string {
  switch (status) {
    case 'editing':
      return 'Editing';
    case 'saving':
      return 'Saving…';
    case 'saved':
      return 'Saved';
    case 'offline':
      return 'Offline';
    case 'reconnecting':
      return 'Reconnecting…';
    case 'failed':
      return 'Sync failed';
    case 'conflict':
      return 'Conflict';
    case 'stuck':
      return 'Sync delayed';
    default:
      return 'Editing';
  }
}