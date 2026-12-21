import { apiClient } from './api-client';

export interface QuizInstructorAttemptListItem {
  id: string;
  submittedAt: string | null;
  percentage: number;
  passed: boolean;
  score: number;
  ungradedQuestions: number;
  student: { id: string; name: string | null; email: string };
}

export interface QuizInstructorAttemptsPage {
  quiz: { id: string; title: string; passingScore: number };
  attempts: QuizInstructorAttemptListItem[];
}

export interface QuizInstructorAttemptReview {
  attemptId: string;
  quizId: string;
  passingScore: number;
  submittedAt: string | null;
  score: number;
  totalPoints: number;
  percentage: number;
  passed: boolean;
  ungradedQuestions: number;
  student: { id: string; name: string | null; email: string };
  result: {
    questions: Array<{
      id: string;
      title: string;
      type: string;
      points: number;
      earnedPoints: number;
      isCorrect: boolean;
      requiresManualGrading?: boolean;
      textAnswer?: string | null;
      options?: Array<{ id: string; text: string; wasSelected?: boolean; isCorrect?: boolean }>;
    }>;
  };
}

interface QuizInstructorMutationResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export async function listQuizInstructorAttempts(quizId: string) {
  const response = await apiClient.get<QuizInstructorMutationResponse<QuizInstructorAttemptsPage>>(
    `/quizzes/${quizId}/attempts`,
  );
  return response.data;
}

export async function getQuizInstructorAttemptReview(quizId: string, attemptId: string) {
  const response = await apiClient.get<QuizInstructorMutationResponse<QuizInstructorAttemptReview>>(
    `/quizzes/${quizId}/attempts/${attemptId}/review`,
  );
  return response.data;
}

export async function getQuizAttemptCounts(quizIds: string[]) {
  if (quizIds.length === 0) {
    return { success: true, message: '', data: { counts: {} as Record<string, number> } };
  }
  const response = await apiClient.get<
    QuizInstructorMutationResponse<{ counts: Record<string, number> }>
  >(`/quizzes/attempt-counts/summary?ids=${encodeURIComponent(quizIds.join(','))}`);
  return response.data;
}