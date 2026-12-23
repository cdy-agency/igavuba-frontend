'use client';

import { useQuery } from '@tanstack/react-query';
import {
  getQuizInstructorAttemptReview,
  listQuizInstructorAttempts,
} from '@/api/quiz-instructor.api';

export const quizInstructorQueryKeys = {
  attempts: (quizId: string) => ['quiz-instructor-attempts', quizId] as const,
  review: (quizId: string, attemptId: string) =>
    ['quiz-instructor-attempt-review', quizId, attemptId] as const,
};

export function useQuizInstructorAttempts(quizId: string, enabled = true) {
  return useQuery({
    queryKey: quizInstructorQueryKeys.attempts(quizId),
    queryFn: () => listQuizInstructorAttempts(quizId),
    enabled: Boolean(quizId) && enabled,
    select: (response) => response.data,
  });
}

export function useQuizInstructorAttemptReview(
  quizId: string,
  attemptId: string,
  enabled = true,
) {
  return useQuery({
    queryKey: quizInstructorQueryKeys.review(quizId, attemptId),
    queryFn: () => getQuizInstructorAttemptReview(quizId, attemptId),
    enabled: Boolean(quizId && attemptId) && enabled,
    select: (response) => response.data,
  });
}