import type { ExamDraftOperation } from './exam-draft-storage';
import {
  isWaitingOnDependencyOperation,
  WAITING_FOR_DEPENDENCY_ERROR,
} from './exam-draft-replay-errors';

/** When dependency deferrals exceed this, surface stuck-sync UX (ops are preserved). */
export const EXAM_DRAFT_STUCK_DEPENDENCY_MS = 90_000;

export const EXAM_DRAFT_SCHEDULER_MAX_DELAY_MS = 30_000;

/** Minimum delay before waking the scheduler (avoids tight loops). */
export const EXAM_DRAFT_SCHEDULER_MIN_DELAY_MS = 50;

export function isStuckDependencyOperation(
  operation: ExamDraftOperation,
  now = Date.now(),
): boolean {
  if (!isWaitingOnDependencyOperation(operation)) {
    return false;
  }
  const since = operation.dependencyWaitSince ?? operation.createdAt;
  return now - since >= EXAM_DRAFT_STUCK_DEPENDENCY_MS;
}

export function hasStuckDependencyOperations(
  operations: ExamDraftOperation[],
  now = Date.now(),
): boolean {
  return operations.some((op) => isStuckDependencyOperation(op, now));
}

/**
 * Milliseconds until the next replay should run, or null if nothing is scheduled.
 * Respects each operation's nextAttemptAt and caps delay for the timer.
 */
export function computeReplaySchedulerDelay(
  operations: ExamDraftOperation[],
  now = Date.now(),
): number | null {
  const pending = operations.filter((op) => op.status === 'pending');
  if (pending.length === 0) {
    return null;
  }

  let nextAt = Number.POSITIVE_INFINITY;
  for (const op of pending) {
    if (op.nextAttemptAt > now) {
      nextAt = Math.min(nextAt, op.nextAttemptAt);
    } else if (isWaitingOnDependencyOperation(op) || op.error?.includes(WAITING_FOR_DEPENDENCY_ERROR)) {
      nextAt = Math.min(nextAt, now + EXAM_DRAFT_SCHEDULER_MIN_DELAY_MS);
    } else if (op.nextAttemptAt <= now) {
      nextAt = Math.min(nextAt, now + EXAM_DRAFT_SCHEDULER_MIN_DELAY_MS);
    }
  }

  if (!Number.isFinite(nextAt)) {
    return null;
  }

  const delay = Math.max(EXAM_DRAFT_SCHEDULER_MIN_DELAY_MS, nextAt - now);
  return Math.min(delay, EXAM_DRAFT_SCHEDULER_MAX_DELAY_MS);
}