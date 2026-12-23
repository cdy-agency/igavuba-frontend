import { QuestionType } from '@/types/question';
import type { QuestionPatchPayload } from '@/lib/exam-draft-payload';

/** Production-shaped payload from `handleSaveMeta` in exam-managed-question-builder. */
export function productionHandleSaveMetaPatch(
  overrides: Partial<QuestionPatchPayload> = {},
): QuestionPatchPayload {
  return {
    title: 'Untitled question',
    instructions: '',
    explanation: undefined,
    points: 1,
    type: QuestionType.SINGLE_CHOICE,
    allowPartialCredit: false,
    config: { shuffleOptions: false },
    ...overrides,
  };
}