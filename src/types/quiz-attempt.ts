import type { AssessmentSettings } from './quiz';
import type { QuestionType } from './question';

export interface LearnerQuizOption {
  id: string;
  text: string;
  order: number;
  isCorrect?: boolean;
  wasSelected?: boolean;
  selectionCorrect?: boolean;
}

export interface LearnerQuizQuestion {
  id: string;
  type: QuestionType;
  title: string;
  instructions?: string | null;
  points: number;
  order: number;
  explanation?: string | null;
  options: LearnerQuizOption[];
  matching?: {
    leftItems: Array<{ id: string; text: string; order: number }>;
    rightItems: Array<{ id: string; text: string }>;
  };
  fillBlanks?: {
    blanks: Array<{ id: string; position: number; placeholder?: string }>;
  };
  shortText?: { maxLength?: number };
  numeric?: { step?: string };
  fileUpload?: {
    acceptedMimeTypes: string[];
    acceptedExtensions: string[];
    maxFiles: number;
    maxSizeBytes: number;
    instructions?: string;
  };
  selectedOptionIds?: string[];
  textAnswer?: string | null;
  textResponse?: unknown;
  isCorrect?: boolean;
  earnedPoints?: number;
  correctSelections?: number | null;
  totalCorrectOptions?: number | null;
  allowPartialCredit?: boolean;
  requiresManualGrading?: boolean;
  gradingUnavailable?: boolean;
}

export interface QuizAttemptSummary {
  id: string;
  score: number;
  percentage: number;
  passed: boolean;
  startedAt: string;
  submittedAt: string | null;
  inProgress: boolean;
}

export interface QuizAttemptHistory {
  quizId: string;
  maxAttempts: number;
  attemptsUsed: number;
  attemptsRemaining: number;
  bestScore: number | null;
  bestPercentage: number | null;
  bestPassed: boolean | null;
  attempts: QuizAttemptSummary[];
}

export interface QuizAttemptStartPayload {
  attemptId: string;
  quizId: string;
  contentId: string;
  courseId: string;
  startedAt: string;
  attemptsUsed: number;
  maxAttempts: number;
  passingScore: number;
  timeLimitMinutes: number | null;
  resumed?: boolean;
  saveRevision?: number;
  currentQuestionIndex?: number;
  savedAnswers?: QuizSubmitAnswerPayload[];
  settings: AssessmentSettings;
  title: string;
  description: string | null;
  instructions: string | null;
  questions: LearnerQuizQuestion[];
}

export type LearnerAnswerState = {
  optionIds: Record<string, string[]>;
  textAnswers: Record<string, string>;
  textResponses: Record<string, unknown>;
};

export interface QuizSubmitAnswerPayload {
  questionId: string;
  selectedOptionIds?: string[];
  textAnswer?: string;
  textResponse?: unknown;
}

export interface QuizSubmitPayload {
  attemptId: string;
  answers: QuizSubmitAnswerPayload[];
}

export interface QuizSubmitResult {
  attemptId: string;
  quizId: string;
  contentId: string;
  courseId: string;
  score: number;
  totalPoints: number;
  percentage: number;
  passed: boolean;
  timeLimitExceeded: boolean;
  attemptsUsed: number;
  attemptsRemaining: number;
  markedComplete: boolean;
  usedBestScore: boolean;
  courseProgress?: number;
  showResults: boolean;
  showCorrectAnswers: boolean;
  message?: string;
  result?: {
    questions: LearnerQuizQuestion[];
  };
}

export interface QuizAttemptMutationResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface LearningQuizContent {
  quizId: string;
  passingScore: number;
  maxAttempts: number;
  timeLimitMinutes: number | null;
  instructions: string | null;
  settings: AssessmentSettings;
}
