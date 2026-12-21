'use client';

import { useEffect, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import {
  AssessmentGradingWorkspace,
  GradingWorkspaceBreadcrumbs,
  type GradingWorkspaceLearnerRow,
} from '@/components/dashboard/assessments/assessment-grading-workspace';
import { buildAssessmentsPath } from '@/lib/course-builder-navigation';
import {
  useQuizInstructorAttempts,
} from '@/hooks/use-quiz-instructor-attempts';
import type { QuizInstructorAttemptListItem } from '@/api/quiz-instructor.api';
import { QuizAttemptReview } from '@/components/dashboard/quizzes/quiz-attempt-review';

function mapQuizRow(attempt: QuizInstructorAttemptListItem): GradingWorkspaceLearnerRow {
  return {
    id: attempt.id,
    name: attempt.student.name ?? attempt.student.email,
    email: attempt.student.email,
    submittedAt: attempt.submittedAt,
    scorePercent: attempt.percentage,
    passed: attempt.passed,
    statusLabel: attempt.passed ? 'Passed' : 'Not passed',
    ungradedCount: attempt.ungradedQuestions,
    needsGrading: attempt.ungradedQuestions > 0,
    isPublished: true,
    gradingMode: attempt.ungradedQuestions > 0 ? 'mixed' : 'auto',
  };
}

export function QuizAttemptsList({ quizId }: { quizId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data, isPending } = useQuizInstructorAttempts(quizId);

  const attempts = data?.attempts ?? [];
  const rows = useMemo(() => attempts.map(mapQuizRow), [attempts]);

  const selectedId = searchParams.get('attempt') ?? (rows[0]?.id ?? null);

  const selectAttempt = (id: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set('attempt', id);
    router.replace(`${pathname}?${next.toString()}`);
  };

  useEffect(() => {
    if (!attempts.length || searchParams.get('attempt')) return;
    selectAttempt(attempts[0]!.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed first selection once
  }, [attempts.length]);

  if (isPending) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <AssessmentGradingWorkspace
      title={data?.quiz.title ?? 'Quiz attempts'}
      breadcrumbs={
        <GradingWorkspaceBreadcrumbs
          items={[
            { label: 'Assessments', href: buildAssessmentsPath('quizzes') },
            { label: 'Quizzes', href: buildAssessmentsPath('quizzes') },
            { label: 'Attempts' },
          ]}
        />
      }
      rows={rows}
      selectedId={selectedId}
      onSelectId={selectAttempt}
      detail={
        selectedId ? (
          <QuizAttemptReview quizId={quizId} attemptId={selectedId} highlightUngraded />
        ) : null
      }
    />
  );
}