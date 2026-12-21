'use client';

import { useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import { AssessmentRichText } from '@/components/quiz/assessment-rich-text';
import { useQuizInstructorAttemptReview } from '@/hooks/use-quiz-instructor-attempts';
import { cn } from '@/lib/utils';
import { GradingStatusBanner } from '@/components/dashboard/assessments/grading-status-banner';
import {
  matchesGradingQuestionFilters,
  useGradingWorkspaceFilters,
} from '@/components/dashboard/assessments/grading-workspace-filter-context';
import { GradingQuestionListHint } from '@/components/dashboard/assessments/grading-question-list-hint';
import { QuestionType } from '@/types/question';

export function QuizAttemptReview({
  quizId,
  attemptId,
  highlightUngraded = false,
}: {
  quizId: string;
  attemptId: string;
  highlightUngraded?: boolean;
}) {
  const { data, isPending } = useQuizInstructorAttemptReview(quizId, attemptId);
  const workspaceFilters = useGradingWorkspaceFilters();

  const questionList = data?.result?.questions;

  const visibleQuestions = useMemo(() => {
    const allQuestions = (questionList ?? []) as QuizReviewQuestion[];
    return allQuestions.filter((question) =>
      matchesGradingQuestionFilters(
        {
          isManual: isManualQuizQuestion(question),
          needsGrading: isQuizQuestionUnmarked(question),
        },
        workspaceFilters,
      ),
    );
  }, [questionList, workspaceFilters]);

  const allQuestions = (questionList ?? []) as QuizReviewQuestion[];

  if (isPending) {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!data) {
    return <p className="text-sm text-muted-foreground">Attempt not found.</p>;
  }

  const questions = allQuestions;
  const correctCount = questions.filter((question: { isCorrect: boolean }) => question.isCorrect)
    .length;
  const incorrectCount = questions.length - correctCount;

  return (
    <div className="space-y-4">
      {highlightUngraded && data.ungradedQuestions > 0 ? (
        <GradingStatusBanner>
          {data.ungradedQuestions} question{data.ungradedQuestions === 1 ? '' : 's'} still need
          your review.
        </GradingStatusBanner>
      ) : null}

      <div className="space-y-3 rounded-lg border bg-card p-4 shadow-sm">
        {data.submittedAt ? (
          <p className="text-xs text-muted-foreground">
            {new Intl.DateTimeFormat(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
            }).format(new Date(data.submittedAt))}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <span>
            <span className="font-medium text-foreground">Questions:</span> {questions.length}
          </span>
          <span>
            <span className="font-medium text-foreground">Correct:</span> {correctCount}
          </span>
          <span>
            <span className="font-medium text-foreground">Incorrect:</span> {incorrectCount}
          </span>
          <span className={cn(data.ungradedQuestions > 0 && 'text-amber-800')}>
            <span className="font-medium text-foreground">Ungraded:</span> {data.ungradedQuestions}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border bg-muted/20 px-4 py-3 text-center">
            <p className="text-xs text-muted-foreground">Score</p>
            <p className="text-2xl font-bold text-primary">{Math.round(data.percentage)}%</p>
          </div>
          <div className="rounded-md border bg-muted/20 px-4 py-3 text-center">
            <p className="text-xs text-muted-foreground">Passing grade</p>
            <p className="text-2xl font-bold text-foreground">{data.passingScore}%</p>
          </div>
        </div>
      </div>

      <GradingQuestionListHint
        visibleCount={visibleQuestions.length}
        totalCount={allQuestions.length}
      />

      <QuestionBreakdown
        questions={visibleQuestions}
        allQuestions={allQuestions}
        highlightUngraded={highlightUngraded}
      />
    </div>
  );
}

type QuizReviewQuestion = {
  id: string;
  title: string;
  type: string;
  points: number;
  earnedPoints: number;
  isCorrect: boolean;
  requiresManualGrading?: boolean;
  textAnswer?: string | null;
  options?: Array<{ id: string; text: string; wasSelected?: boolean; isCorrect?: boolean }>;
};

function isManualQuizQuestion(question: QuizReviewQuestion) {
  return Boolean(
    question.requiresManualGrading ||
      question.type === QuestionType.ESSAY ||
      question.type === QuestionType.FILE_UPLOAD ||
      question.type === QuestionType.SHORT_TEXT,
  );
}

function isQuizQuestionUnmarked(question: QuizReviewQuestion) {
  if (!isManualQuizQuestion(question)) return false;
  if (question.type === QuestionType.ESSAY || question.type === QuestionType.SHORT_TEXT) {
    return question.earnedPoints === 0 && !question.isCorrect;
  }
  return Boolean(question.requiresManualGrading) && question.earnedPoints === 0;
}

function QuestionBreakdown({
  questions,
  allQuestions,
  highlightUngraded,
}: {
  questions: QuizReviewQuestion[];
  allQuestions: QuizReviewQuestion[];
  highlightUngraded: boolean;
}) {
  if (questions.length === 0 && allQuestions.length > 0) {
    return (
      <p className="rounded-lg border border-dashed bg-card px-4 py-8 text-center text-sm text-muted-foreground">
        No questions match the active filters. Clear filters in the sidebar to see all{' '}
        {allQuestions.length} questions.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {questions.map((question) => {
        const index = allQuestions.findIndex((entry) => entry.id === question.id);
        const needsMark = highlightUngraded && isQuizQuestionUnmarked(question);

        return (
          <article
            key={question.id}
            className={cn(
              'rounded-lg border bg-card p-4 shadow-sm',
              needsMark && 'border-amber-400 ring-2 ring-amber-200/80',
            )}
          >
            <QuestionHeader
              index={index >= 0 ? index : 0}
              question={question}
              needsMark={needsMark}
            />
            <h3 className="mt-2 text-sm font-semibold text-foreground">{question.title}</h3>
            {question.textAnswer ? (
              <div className="mt-3 rounded-md border bg-muted/20 px-3 py-2">
                <AssessmentRichText value={question.textAnswer} />
              </div>
            ) : null}
            {question.options?.length ? (
              <ul className="mt-3 space-y-1.5">
                {question.options.map((option) => (
                  <li
                    key={option.id}
                    className={cn(
                      'rounded-md border px-3 py-2 text-sm',
                      option.wasSelected && option.isCorrect && 'border-emerald-300 bg-emerald-50',
                      option.wasSelected && option.isCorrect === false && 'border-red-300 bg-red-50',
                    )}
                  >
                    {option.text}
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

function QuestionHeader({
  index,
  question,
  needsMark,
}: {
  index: number;
  question: {
    earnedPoints: number;
    points: number;
    type: string;
    isCorrect: boolean;
  };
  needsMark: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span className="font-semibold text-foreground">Question {index + 1}</span>
      <span>
        {question.earnedPoints}/{question.points} pt
      </span>
      <span className="uppercase">{question.type.replaceAll('_', ' ')}</span>
      {needsMark ? (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
          Unmarked
        </span>
      ) : question.isCorrect ? (
        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
          Correct
        </span>
      ) : (
        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">
          Incorrect
        </span>
      )}
    </div>
  );
}