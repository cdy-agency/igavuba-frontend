import { QuestionType } from '@/types/question';

/** Matches backend storage for "unlimited" quiz/exam attempts. */
export const QUIZ_UNLIMITED_ATTEMPTS = 999;

export function isUnlimitedQuizAttempts(maxAttempts: number): boolean {
  return maxAttempts >= QUIZ_UNLIMITED_ATTEMPTS;
}

export function formatQuizAttemptsCap(maxAttempts: number): string {
  return isUnlimitedQuizAttempts(maxAttempts) ? 'Unlimited' : String(maxAttempts);
}
import type { DraftQuestionOptionValues, DraftQuestionValues } from '@/schema/question.schema';
import type { QuestionOption } from '@/types/question';

export function questionOptionsChanged(previous: QuestionOption[], next: QuestionOption[]): boolean {
  return previous.length !== next.length || next.some((option, index) => {
    const current = previous[index];
    return !current || current.id !== option.id || current.text !== option.text ||
      current.isCorrect !== option.isCorrect || current.order !== option.order;
  });
}

export function createClientId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

import { defaultConfigForType, defaultFillBlankStarter } from '@/utils/question-utils';

export function getDefaultOptionsForType(type: QuestionType): DraftQuestionOptionValues[] {
  if (
    type === QuestionType.ESSAY ||
    type === QuestionType.SHORT_TEXT ||
    type === QuestionType.MATCHING ||
    type === QuestionType.FILL_BLANKS ||
    type === QuestionType.NUMERIC ||
    type === QuestionType.FILE_UPLOAD
  ) {
    return [];
  }

  if (type === QuestionType.TRUE_FALSE) {
    return [
      { clientId: createClientId(), text: 'True', isCorrect: true },
      { clientId: createClientId(), text: 'False', isCorrect: false },
    ];
  }

  return [
    { clientId: createClientId(), text: 'Option 1', isCorrect: false },
    { clientId: createClientId(), text: 'Option 2', isCorrect: false },
  ];
}

export function createEmptyDraftQuestion(type: QuestionType): DraftQuestionValues {
  return {
    clientId: createClientId(),
    type,
    title: '',
    points: 1,
    allowPartialCredit: false,
    config: defaultConfigForType(type),
    options: getDefaultOptionsForType(type),
  };
}

export function applyQuestionTypeChange(
  current: DraftQuestionValues,
  nextType: QuestionType,
): DraftQuestionValues {
  if (nextType === QuestionType.FILL_BLANKS) {
    const starter = defaultFillBlankStarter();
    return {
      ...current,
      type: nextType,
      title: starter.title,
      options: getDefaultOptionsForType(nextType),
      config: starter.config,
      allowPartialCredit: false,
    };
  }

  return {
    ...current,
    type: nextType,
    options: getDefaultOptionsForType(nextType),
    config: defaultConfigForType(nextType),
    allowPartialCredit: false,
  };
}

export function createEmptyDraftOption(optionIndex: number): DraftQuestionOptionValues {
  return {
    clientId: createClientId(),
    text: `Option ${optionIndex}`,
    isCorrect: false,
  };
}

export function nextOptionLabel(optionCount: number): string {
  return `Option ${optionCount + 1}`;
}

export function questionTypeLabel(type: QuestionType): string {
  switch (type) {
    case QuestionType.SINGLE_CHOICE:
      return 'Single Choice';
    case QuestionType.MULTIPLE_CHOICE:
      return 'Multiple Choice';
    case QuestionType.TRUE_FALSE:
      return 'True/False';
    case QuestionType.ESSAY:
      return 'Essay';
    default:
      return type;
  }
}

export function defaultQuizSettings() {
  return {
    showResults: true,
    showCorrectAnswers: true,
    shuffleQuestions: false,
    shuffleOptions: false,
  };
}
