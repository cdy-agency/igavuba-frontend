export type ExamAttemptStatus =
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'PENDING_MANUAL_REVIEW'
  | 'GRADED'
  | 'PUBLISHED';

export interface ExamQuestionOption {
  id: string;
  text: string;
  order: number;
  isCorrect?: boolean;
}

export interface ExamQuestion {
  id: string;
  examId?: string | null;
  examSectionId?: string | null;
  type: string;
  title: string;
  instructions?: string | null;
  explanation?: string | null;
  points: number;
  order: number;
  allowPartialCredit?: boolean;
  config?: unknown;
  isManualGraded?: boolean;
  options: ExamQuestionOption[];
}

export interface ExamDetail {
  id: string;
  logicalExamId: string;
  assessmentId: string;
  passingScore: number;
  maxAttempts: number;
  timeLimitMinutes: number | null;
  availableFrom: string | null;
  availableTo: string | null;
  required?: boolean;
  countsTowardCertificate?: boolean;
  blockProgressUntilPassed?: boolean;
  assessment: {
    id: string;
    contentId: string;
    title: string;
    description: string | null;
    instructions: string | null;
    settings: {
      showResults: boolean;
      showCorrectAnswers: boolean;
      shuffleQuestions: boolean;
      shuffleOptions: boolean;
    };
    content: {
      id: string;
      isPublished: boolean;
    };
  };
  questions: ExamQuestion[];
  sections: Array<{ id: string; title: string; order: number }>;
}

export interface ExamListItem {
  examId: string;
  contentId: string;
  title: string;
  moduleId?: string;
  moduleTitle?: string;
  courseId?: string;
  courseTitle?: string;
  courseSlug?: string;
  isFinalExam?: boolean;
  questionsCount: number;
  passingScore: number;
  maxAttempts: number;
  submissionsCount?: number;
  createdAt: string;
}

export interface ExamSubmissionListItem {
  id: string;
  status: ExamAttemptStatus;
  learnerProfileId?: string;
  student: { id: string; name: string | null; email: string };
  submittedAt: string | null;
  autoScore: number;
  manualScore: number;
  finalScore: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  essayQuestions: number;
  publishedAt: string | null;
}

export interface ExamMutationResponse<T = ExamDetail> {
  success: boolean;
  message: string;
  data: T;
}

export interface UpdateExamPayload {
  title?: string;
  description?: string;
  instructions?: string;
  settings?: {
    showResults?: boolean;
    showCorrectAnswers?: boolean;
    shuffleQuestions?: boolean;
    shuffleOptions?: boolean;
  };
  passingScore?: number;
  maxAttempts?: number;
  timeLimitMinutes?: number | null;
  availableFrom?: string | null;
  availableTo?: string | null;
  isPublished?: boolean;
  required?: boolean;
  countsTowardCertificate?: boolean;
  blockProgressUntilPassed?: boolean;
}
