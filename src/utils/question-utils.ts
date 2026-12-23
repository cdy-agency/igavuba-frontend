import { QuestionType } from '@/types/question';
import { createClientId } from '@/lib/quiz-utils';
import type {
  FillBlankConfig,
  FillBlanksQuestionConfig,
  MatchingPairConfig,
  MatchingQuestionConfig,
} from '@/types/question-config';
import { BLANK_MARKER } from '@/types/question-config';

/** Includes legacy API value `LONG_TEXT` until data is fully migrated. */
export function isLongTextType(type: QuestionType | string) {
  return type === QuestionType.ESSAY || type === 'LONG_TEXT';
}

export function isOptionBasedType(type: QuestionType) {
  return (
    type === QuestionType.SINGLE_CHOICE ||
    type === QuestionType.MULTIPLE_CHOICE ||
    type === QuestionType.TRUE_FALSE
  );
}

export function isManualGradedType(type: QuestionType) {
  return isLongTextType(type) || type === QuestionType.FILE_UPLOAD;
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
    case QuestionType.SHORT_TEXT:
      return 'Short Text';
    case QuestionType.MATCHING:
      return 'Matching';
    case QuestionType.FILL_BLANKS:
      return 'Fill in the Blanks';
    case QuestionType.NUMERIC:
      return 'Numeric';
    case QuestionType.FILE_UPLOAD:
      return 'File Upload';
    default:
      return type;
  }
}

export function createEmptyMatchingPair(order: number): MatchingPairConfig {
  const pairId = createClientId();
  return {
    id: pairId,
    leftId: createClientId(),
    rightId: createClientId(),
    leftText: '',
    rightText: '',
    order,
  };
}

export function defaultMatchingConfig(): MatchingQuestionConfig {
  return { pairs: [createEmptyMatchingPair(1)] };
}

export function createEmptyFillBlank(position: number): FillBlankConfig {
  return {
    id: createClientId(),
    position,
    answers: [''],
    alternatives: [],
    caseSensitive: false,
    placeholder: '',
  };
}

export function countBlankMarkers(content: string) {
  return (content.match(/\[blank\]/gi) ?? []).length;
}

export function splitFillBlankContent(content: string) {
  return content.split(/\[blank\]/i);
}

export type FillBlankTitleSegment =
  | { type: 'text'; value: string }
  | { type: 'blank'; id: string };

export const FILL_BLANK_EXAMPLE = {
  title: `Water is made of hydrogen and ${BLANK_MARKER}.`,
  blanks: [{ primary: 'oxygen', alternatives: ['O2'] }],
};

export function parseFillBlankTitleToSegments(title: string): FillBlankTitleSegment[] {
  const markerCount = countBlankMarkers(title);
  if (markerCount === 0) {
    return [{ type: 'text', value: title }];
  }

  const parts = splitFillBlankContent(title);
  const segments: FillBlankTitleSegment[] = [];

  for (let index = 0; index < parts.length; index += 1) {
    segments.push({ type: 'text', value: parts[index] ?? '' });
    if (index < parts.length - 1) {
      segments.push({ type: 'blank', id: `blank-${index}` });
    }
  }

  return segments;
}

export function buildFillBlankTitleFromSegments(segments: FillBlankTitleSegment[]): string {
  return segments
    .map((segment) => (segment.type === 'text' ? segment.value : BLANK_MARKER))
    .join('');
}

export function defaultFillBlankSegments(): FillBlankTitleSegment[] {
  return [
    { type: 'text', value: 'The capital of France is ' },
    { type: 'blank', id: 'blank-0' },
    { type: 'text', value: '.' },
  ];
}

export function defaultFillBlankStarter() {
  const title = buildFillBlankTitleFromSegments(defaultFillBlankSegments());
  const config: FillBlanksQuestionConfig = {
    blanks: [{ ...createEmptyFillBlank(0), answers: ['Paris'] }],
  };
  return { title, config };
}

export function defaultConfigForType(type: QuestionType): Record<string, unknown> | undefined {
  switch (type) {
    case QuestionType.MATCHING:
      return defaultMatchingConfig();
    case QuestionType.FILL_BLANKS:
      return { blanks: [createEmptyFillBlank(0)] };
    case QuestionType.SHORT_TEXT:
      return { acceptedAnswers: [''], caseSensitive: false };
    case QuestionType.NUMERIC:
      return { correctValue: 0, tolerance: 0, toleranceType: 'ABSOLUTE' };
    case QuestionType.FILE_UPLOAD:
      return { maxFiles: 1, maxSizeBytes: 10 * 1024 * 1024 };
    default:
      return undefined;
  }
}

import type { LearnerQuizQuestion } from '@/types/quiz-attempt';
import type { LearnerAnswerState } from '@/types/quiz-attempt';
import type { QuizSubmitAnswerPayload } from '@/types/quiz-attempt';

export function emptyLearnerAnswerState(): LearnerAnswerState {
  return { optionIds: {}, textAnswers: {}, textResponses: {} };
}

export function hydrateLearnerAnswerState(
  savedAnswers: QuizSubmitAnswerPayload[],
): LearnerAnswerState {
  const state = emptyLearnerAnswerState();
  for (const answer of savedAnswers) {
    if (answer.selectedOptionIds?.length) {
      state.optionIds[answer.questionId] = [...answer.selectedOptionIds];
    } else if (answer.selectedOptionIds) {
      state.optionIds[answer.questionId] = [];
    }
    if (typeof answer.textAnswer === 'string' && answer.textAnswer.length > 0) {
      state.textAnswers[answer.questionId] = answer.textAnswer;
    }
    if (answer.textResponse !== undefined) {
      state.textResponses[answer.questionId] = answer.textResponse;
    }
  }
  return state;
}

export function hydrateLearnerAnswerStateFromRecord(
  answers: Record<string, unknown>,
): LearnerAnswerState {
  const payloads: QuizSubmitAnswerPayload[] = Object.entries(answers).map(
    ([questionId, value]) => {
      const record =
        value && typeof value === 'object' ? (value as QuizSubmitAnswerPayload) : { questionId };
      return { ...record, questionId };
    },
  );
  return hydrateLearnerAnswerState(payloads);
}

export function mergeLearnerAnswerStates(
  base: LearnerAnswerState,
  overlay: LearnerAnswerState,
): LearnerAnswerState {
  return {
    optionIds: { ...base.optionIds, ...overlay.optionIds },
    textAnswers: { ...base.textAnswers, ...overlay.textAnswers },
    textResponses: { ...base.textResponses, ...overlay.textResponses },
  };
}

export function buildAnswersRecord(
  questions: LearnerQuizQuestion[],
  state: LearnerAnswerState,
): Record<string, unknown> {
  const payloads = buildQuizSubmitAnswers(questions, state);
  return Object.fromEntries(payloads.map((answer) => [answer.questionId, answer]));
}

export function buildQuestionLayoutFromLearnerQuestions(
  questions: Array<{ id: string; options: Array<{ id: string }> }>,
) {
  const questionOrder = questions.map((question) => question.id);
  const shuffledOptionsOrder: Record<string, string[]> = {};
  for (const question of questions) {
    if (question.options.length > 0) {
      shuffledOptionsOrder[question.id] = question.options.map((option) => option.id);
    }
  }
  return { questionOrder, shuffledOptionsOrder };
}

export function buildQuizSubmitAnswers(
  questions: LearnerQuizQuestion[],
  state: LearnerAnswerState,
): QuizSubmitAnswerPayload[] {
  return questions.map((question) => {
    if (isOptionBasedType(question.type)) {
      return {
        questionId: question.id,
        selectedOptionIds: state.optionIds[question.id] ?? [],
      };
    }
    if (isLongTextType(question.type)) {
      return {
        questionId: question.id,
        selectedOptionIds: [],
        textAnswer: state.textAnswers[question.id] ?? '',
      };
    }
    return {
      questionId: question.id,
      selectedOptionIds: [],
      textResponse: state.textResponses[question.id],
    };
  });
}

export { BLANK_MARKER };