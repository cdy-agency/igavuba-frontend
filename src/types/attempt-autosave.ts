export type AttemptSubmitState = 'NOT_SUBMITTED' | 'SUBMIT_PENDING';

export interface ExamAutosaveSnapshot {
  attemptId: string;
  quizId: string;
  userId: string;
  institutionId?: string;
  updatedAt: string;
  clientRevision: number;
  remainingSeconds?: number;
  currentQuestionIndex?: number;
  answers: Record<string, unknown>;
  questionOrder: string[];
  shuffledOptionsOrder?: Record<string, string[]>;
  submitState?: AttemptSubmitState;
  pendingServerSync: boolean;
}

export interface AttemptAutosavePayload {
  attemptId: string;
  expectedSaveRevision: number;
  currentQuestionIndex?: number;
  questionOrder?: string[];
  shuffledOptionsOrder?: Record<string, string[]>;
  answers?: Array<{
    questionId: string;
    selectedOptionIds?: string[];
    textAnswer?: string;
    textResponse?: unknown;
  }>;
}

export interface AttemptAutosaveResult {
  attemptId: string;
  saveRevision: number;
  progress: {
    currentQuestionIndex?: number;
    questionOrder?: string[];
    shuffledOptionsOrder?: Record<string, string[]>;
  };
  savedAnswers: AttemptAutosavePayload['answers'];
}