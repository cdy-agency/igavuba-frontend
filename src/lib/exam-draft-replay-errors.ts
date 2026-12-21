import { isAxiosError } from 'axios';
import type { ExamDraftOperation } from './exam-draft-storage';
import { getApiErrorMessage, getApiErrorResponseData } from '@/lib/api-error';

export const UNMAPPED_CLIENT_ID_REASON = 'Client-generated id is not mapped to a server id yet';
export const REVISION_IDENTITY_PENDING_REASON =
  'Revision clone identity is incomplete; cannot remap pending operations';
export const WAITING_FOR_DEPENDENCY_ERROR = 'Waiting for dependent changes to sync';
export const INTEGRITY_CONFLICT_ERROR = 'Could not map question identity after revision clone';
export const PHYSICAL_EXAM_MISMATCH_ERROR = 'Physical exam id no longer matches this draft scope';
export const STUCK_SYNC_USER_MESSAGE =
  'Sync is taking longer than expected. Your changes are still saved on this device.';

export const DEFER_RETRY_MS = 250;

const EXAM_ORDER_CONFLICT_PHRASES = [
  'question order is already in use',
  'option order is already in use',
];

export type ReplayTransportClassification = {
  outcome: 'retry' | 'failed' | 'conflict';
  message: string;
};

export type ReplayTransportClassificationOptions = {
  /** When revision clone identity is still loading, some 404s are retried rather than failing permanently. */
  revisionIdentityIncomplete?: boolean;
};

function responseMessage(error: unknown): string {
  return getApiErrorMessage(error, 'Unable to apply an exam change.');
}

function isExamOrderingConflict409(error: unknown): boolean {
  const data = getApiErrorResponseData(error);
  const code = typeof data?.code === 'string' ? data.code : '';
  if (code === 'AUTOSAVE_REVISION_CONFLICT') {
    return false;
  }
  const message = responseMessage(error).toLowerCase();
  return EXAM_ORDER_CONFLICT_PHRASES.some((phrase) => message.includes(phrase));
}

/** Classify API/transport failures — do not retry validation or auth indefinitely. */
export function classifyReplayTransportError(
  error: unknown,
  options: ReplayTransportClassificationOptions = {},
): ReplayTransportClassification {
  if (!isAxiosError(error)) {
    return { outcome: 'retry', message: 'Network or server error; will retry' };
  }

  if (!error.response) {
    return { outcome: 'retry', message: 'Network or server error; will retry' };
  }

  const status = error.response.status;

  if (status === 401 || status === 403) {
    return {
      outcome: 'failed',
      message: status === 401 ? 'Session expired while syncing.' : 'Permission denied while syncing.',
    };
  }

  if (status === 400 || status === 422) {
    return {
      outcome: 'failed',
      message: responseMessage(error),
    };
  }

  if (status === 404) {
    if (options.revisionIdentityIncomplete) {
      return {
        outcome: 'retry',
        message: 'Waiting for exam question mappings to finish loading.',
      };
    }
    return {
      outcome: 'failed',
      message: 'A question or option no longer exists on the server.',
    };
  }

  if (status === 409) {
    if (isExamOrderingConflict409(error)) {
      return { outcome: 'retry', message: 'Temporary ordering conflict; will retry' };
    }
    return {
      outcome: 'conflict',
      message: responseMessage(error),
    };
  }

  if (status === 429) {
    return { outcome: 'retry', message: 'Too many requests; will retry' };
  }

  if (status >= 500) {
    return { outcome: 'retry', message: 'Server error; will retry' };
  }

  return {
    outcome: 'failed',
    message: 'Unable to apply an exam change.',
  };
}

export function isIntegrityConflictOperation(operation: ExamDraftOperation): boolean {
  if (operation.status !== 'conflict') {
    return false;
  }
  if (operation.error?.includes(PHYSICAL_EXAM_MISMATCH_ERROR)) {
    return true;
  }
  if (operation.error?.includes('revision clone map')) {
    return true;
  }
  if (operation.error?.includes('not present in the revision clone map')) {
    return true;
  }
  return false;
}

/** Sync/mapping conflicts that may clear after creates or clone maps load. */
export function isRecoverableSyncConflictOperation(operation: ExamDraftOperation): boolean {
  if (operation.status !== 'conflict') {
    return false;
  }
  if (isIntegrityConflictOperation(operation)) {
    return false;
  }
  if (operation.error?.includes(INTEGRITY_CONFLICT_ERROR)) {
    return true;
  }
  return true;
}

export function reconcileOperationBeforeReplay(operation: ExamDraftOperation): ExamDraftOperation {
  if (!isRecoverableSyncConflictOperation(operation)) {
    return operation;
  }
  return {
    ...operation,
    status: 'pending',
    nextAttemptAt: 0,
    error: undefined,
  };
}

export function isWaitingOnDependencyOperation(operation: ExamDraftOperation): boolean {
  return (
    operation.status === 'pending' &&
    Boolean(operation.error?.includes(WAITING_FOR_DEPENDENCY_ERROR))
  );
}