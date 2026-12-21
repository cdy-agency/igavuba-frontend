import type { ExamDraftOperation } from './exam-draft-storage';
import type { ExamDraftReplayOutcome } from './exam-draft-replay';
import {
  DEFER_RETRY_MS,
  INTEGRITY_CONFLICT_ERROR,
  WAITING_FOR_DEPENDENCY_ERROR,
  classifyReplayTransportError,
} from './exam-draft-replay-errors';

export const MAX_EXAM_DRAFT_REPLAY_ATTEMPTS = 5;
export const MAX_EXAM_DRAFT_REPLAY_PASSES = 12;

export type ReplayOutcomePersistence =
  | { type: 'ack' }
  | { type: 'defer'; operation: ExamDraftOperation }
  | { type: 'retry'; operation: ExamDraftOperation; userMessage: string }
  | { type: 'conflict'; operation: ExamDraftOperation; integrity: boolean }
  | { type: 'failed'; operation: ExamDraftOperation };

export function nextOperationAfterReplayOutcome(
  operation: ExamDraftOperation,
  outcome: ExamDraftReplayOutcome,
  options: {
    maxAttempts?: number;
    integrityConflict?: boolean;
    transportError?: unknown;
    failedMessage?: string;
  } = {},
): ReplayOutcomePersistence {
  const maxAttempts = options.maxAttempts ?? MAX_EXAM_DRAFT_REPLAY_ATTEMPTS;

  if (outcome === 'acked') {
    return { type: 'ack' };
  }

  if (outcome === 'defer') {
    return {
      type: 'defer',
      operation: {
        ...operation,
        status: 'pending',
        error: WAITING_FOR_DEPENDENCY_ERROR,
        nextAttemptAt: Date.now() + DEFER_RETRY_MS,
        dependencyWaitSince: operation.dependencyWaitSince ?? Date.now(),
      },
    };
  }

  if (outcome === 'failed') {
    return {
      type: 'failed',
      operation: {
        ...operation,
        status: 'failed',
        error: options.failedMessage ?? 'Unable to apply an exam change.',
      },
    };
  }

  if (outcome === 'conflict') {
    const integrity = options.integrityConflict ?? true;
    return {
      type: 'conflict',
      integrity,
      operation: {
        ...operation,
        status: 'conflict',
        error: INTEGRITY_CONFLICT_ERROR,
      },
    };
  }

  const transport =
    options.transportError !== undefined
      ? classifyReplayTransportError(options.transportError)
      : { outcome: 'retry' as const, message: 'Network or server error; will retry' };

  if (transport.outcome === 'conflict') {
    return {
      type: 'conflict',
      integrity: true,
      operation: {
        ...operation,
        status: 'conflict',
        error: transport.message,
      },
    };
  }

  if (transport.outcome === 'failed') {
    return {
      type: 'failed',
      operation: {
        ...operation,
        status: 'failed',
        error: transport.message,
      },
    };
  }

  const attempts = operation.attempts + 1;
  if (attempts >= maxAttempts) {
    return {
      type: 'failed',
      operation: {
        ...operation,
        status: 'failed',
        attempts,
        error: 'Maximum sync attempts exceeded after network errors',
      },
    };
  }

  return {
    type: 'retry',
    userMessage: transport.message,
    operation: {
      ...operation,
      status: 'pending',
      attempts,
      nextAttemptAt: Date.now() + Math.min(30_000, 1000 * 2 ** attempts),
      error: transport.message,
    },
  };
}