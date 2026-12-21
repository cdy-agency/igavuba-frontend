import type { UpdateExamPayload } from '@/api/exam.api';
import type { ExamQuestionIdMapping } from './exam-draft-question-identity';

export interface ExamDraftSnapshotData {
  meta?: UpdateExamPayload;
  /** Server clone map for live→draft revision transitions (never order-only replay). */
  revisionIdMapping?: ExamQuestionIdMapping | null;
  /** When false, revision transitions must not replay using partial/legacy maps. */
  revisionIdentityComplete?: boolean;
  /** Client-generated ids mapped to server ids after successful creates. */
  clientQuestionIdToServerId?: Record<string, string>;
  clientOptionIdToServerId?: Record<string, string>;
}

export function parseExamDraftSnapshotData(data: unknown): ExamDraftSnapshotData {
  if (!data || typeof data !== 'object') {
    return {};
  }
  return data as ExamDraftSnapshotData;
}