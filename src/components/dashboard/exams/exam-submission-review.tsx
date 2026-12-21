'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AssessmentRichText } from '@/components/quiz/assessment-rich-text';
import {
  useExamSubmissionDetail,
  useGradeExamAnswer,
  usePublishExamResult,
  useExamDetail,
} from '@/hooks/use-exam';
import { QuestionType } from '@/types/question';
import { buildAssessmentsPath } from '@/lib/course-builder-navigation';
import { GrantAttemptActions } from '@/components/academic/grant-attempt-actions';
import { toast } from '@/lib/toast';
import { GradingStatusBanner } from '@/components/dashboard/assessments/grading-status-banner';
import { CheckCircle2 } from 'lucide-react';
import {
  matchesGradingQuestionFilters,
  useGradingWorkspaceFilters,
} from '@/components/dashboard/assessments/grading-workspace-filter-context';
import { GradingQuestionListHint } from '@/components/dashboard/assessments/grading-question-list-hint';

type ExamAnswerReview = {
  id: string;
  questionId: string;
  questionTitle: string;
  questionType: string;
  maxPoints: number;
  selectedOptionIds: string[];
  textAnswer: string | null;
  autoScore: number | null;
  manualScore: number | null;
  feedback: string | null;
  gradingStatus: string;
  options?: Array<{
    id: string;
    text: string;
    isCorrect: boolean;
    wasSelected: boolean;
  }>;
};

export function ExamSubmissionReview({
  examId,
  attemptId,
  embedded = false,
  highlightUngraded = false,
}: {
  examId: string;
  attemptId: string;
  embedded?: boolean;
  highlightUngraded?: boolean;
}) {
  const { data, isPending } = useExamSubmissionDetail(attemptId, Boolean(attemptId));
  const { data: exam } = useExamDetail(examId, Boolean(examId));
  const gradeEssay = useGradeExamAnswer(examId, attemptId);
  const publishResult = usePublishExamResult(examId);
  const workspaceFilters = useGradingWorkspaceFilters();

  const [essayGrades, setEssayGrades] = useState<
    Record<string, { score: string; feedback: string }>
  >({});

  const submissionAnswers = (data?.answers ?? []) as ExamAnswerReview[];
  const isPublished = data?.status === 'PUBLISHED';

  const allAnswers = useMemo(
    () => mergeExamAnswersWithQuestionBank(exam?.questions ?? [], submissionAnswers),
    [exam?.questions, submissionAnswers],
  );

  const visibleAnswers = useMemo(() => {
    return allAnswers.filter((answer) =>
      matchesGradingQuestionFilters(
        {
          isManual: isManualExamQuestionType(answer.questionType),
          needsGrading:
            isManualExamQuestionType(answer.questionType) &&
            !isPublished &&
            answer.manualScore == null,
        },
        workspaceFilters,
      ),
    );
  }, [allAnswers, isPublished, workspaceFilters]);

  useEffect(() => {
    if (!data?.answers) return;
    const next: Record<string, { score: string; feedback: string }> = {};
    for (const answer of data.answers) {
      if (answer.questionType === QuestionType.ESSAY) {
        next[answer.id] = {
          score: answer.manualScore?.toString() ?? '',
          feedback: answer.feedback ?? '',
        };
      }
    }
    setEssayGrades(next);
  }, [data]);

  if (isPending) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-lg border px-6 py-12 text-center text-sm text-muted-foreground">
        Submission not found.
      </div>
    );
  }

  const answers = allAnswers;

  const ungradedEssayCount = answers.filter(
    (answer) => answer.questionType === QuestionType.ESSAY && answer.manualScore == null,
  ).length;

  const questionCount = answers.length;
  const autoGradedCorrect = answers.filter(
    (answer) =>
      answer.questionType !== QuestionType.ESSAY &&
      (answer.autoScore ?? 0) >= answer.maxPoints &&
      answer.maxPoints > 0,
  ).length;
  const autoGradedWrong = answers.filter(
    (answer) =>
      answer.questionType !== QuestionType.ESSAY &&
      answer.maxPoints > 0 &&
      (answer.autoScore ?? 0) < answer.maxPoints,
  ).length;

  return (
    <div className="space-y-4">
      {!embedded ? (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href={buildAssessmentsPath('exams')} className="hover:text-foreground">
              Assessments
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span>Exams</span>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/dashboard/exams/${examId}/submissions`} className="hover:text-foreground">
              Submissions
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="font-medium text-foreground">Review</span>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Exam submission</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {data.student.name ?? data.student.email} · {data.status}
              </p>
            </div>
            {data.learnerProfileId && exam?.assessmentId ? (
              <GrantAttemptActions
                assessmentId={exam.assessmentId}
                learnerProfileId={data.learnerProfileId}
                learnerName={data.student.name}
                assessmentTitle={exam.assessment.title}
              />
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {data.student.name ?? data.student.email} · {data.status}
          </p>
          {data.learnerProfileId && exam?.assessmentId ? (
            <GrantAttemptActions
              assessmentId={exam.assessmentId}
              learnerProfileId={data.learnerProfileId}
              learnerName={data.student.name}
              assessmentTitle={exam.assessment.title}
            />
          ) : null}
        </div>
      )}

      {highlightUngraded && ungradedEssayCount > 0 && !isPublished ? (
        <GradingStatusBanner>
          {ungradedEssayCount} essay{' '}
          {ungradedEssayCount === 1 ? 'question needs' : 'questions need'} your score before you can
          publish.
        </GradingStatusBanner>
      ) : null}

      <ExamSubmissionSummaryStrip
        questionCount={questionCount}
        correct={autoGradedCorrect}
        incorrect={autoGradedWrong}
        ungraded={ungradedEssayCount}
        percentage={data.percentage}
        passingScore={exam?.passingScore ?? 0}
        submittedAt={data.submittedAt}
      />

      <GradingQuestionListHint visibleCount={visibleAnswers.length} totalCount={allAnswers.length} />

      <div className="space-y-3">
        {visibleAnswers.length === 0 ? (
          <p className="rounded-lg border border-dashed bg-card px-4 py-8 text-center text-sm text-muted-foreground">
            No questions match the active filters. Clear filters in the sidebar to see all{' '}
            {allAnswers.length} questions.
          </p>
        ) : null}
        {visibleAnswers.map((answer) => {
          const index = allAnswers.findIndex((entry) => entry.questionId === answer.questionId);
          return (
          <ExamQuestionReviewCard
            key={answer.id}
            answer={answer}
            index={index >= 0 ? index : 0}
            isPublished={isPublished}
            highlightUngraded={highlightUngraded}
            grade={essayGrades[answer.id] ?? { score: '', feedback: '' }}
            onGradeChange={(next) =>
              setEssayGrades((current) => ({
                ...current,
                [answer.id]: next,
              }))
            }
            onSaveEssay={async () => {
              const grade = essayGrades[answer.id] ?? { score: '', feedback: '' };
              const score = Number(grade.score);
              if (Number.isNaN(score) || score < 0 || score > answer.maxPoints) {
                toast.error(`Enter a score between 0 and ${answer.maxPoints}`);
                return;
              }
              await gradeEssay.mutateAsync({
                answerId: answer.id,
                score,
                feedback: grade.feedback.trim() || undefined,
              });
            }}
            isSaving={gradeEssay.isPending}
          />
          );
        })}
      </div>

      {!isPublished ? (
        <Button
          type="button"
          onClick={() => publishResult.mutate(attemptId)}
          disabled={publishResult.isPending}
        >
          Publish result
        </Button>
      ) : (
        <p className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          Results published
        </p>
      )}
    </div>
  );
}

function isManualExamQuestionType(type: string) {
  return type === QuestionType.ESSAY || type === QuestionType.FILE_UPLOAD;
}

function mergeExamAnswersWithQuestionBank(
  examQuestions: Array<{
    id: string;
    title: string;
    type: string;
    points: number;
    order: number;
    options: Array<{ id: string; text: string; isCorrect: boolean }>;
  }>,
  submissionAnswers: ExamAnswerReview[],
): ExamAnswerReview[] {
  if (examQuestions.length === 0) {
    return submissionAnswers;
  }

  const answersByQuestionId = new Map(
    submissionAnswers.map((answer) => [answer.questionId, answer]),
  );

  const ordered = [...examQuestions].sort((left, right) => left.order - right.order);

  return ordered.map((question) => {
    const existing = answersByQuestionId.get(question.id);
    if (existing) {
      return existing;
    }

    return {
      id: `placeholder-${question.id}`,
      questionId: question.id,
      questionTitle: question.title,
      questionType: question.type,
      maxPoints: question.points,
      selectedOptionIds: [],
      textAnswer: null,
      autoScore: 0,
      manualScore: null,
      feedback: null,
      gradingStatus: 'MISSING',
      options: question.options.map((option) => ({
        id: option.id,
        text: option.text,
        isCorrect: option.isCorrect,
        wasSelected: false,
      })),
    };
  });
}

function formatSubmittedAt(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function ExamSubmissionSummaryStrip({
  questionCount,
  correct,
  incorrect,
  ungraded,
  percentage,
  passingScore,
  submittedAt,
}: {
  questionCount: number;
  correct: number;
  incorrect: number;
  ungraded: number;
  percentage: number;
  passingScore: number;
  submittedAt: string | null;
}) {
  return (
    <div className="space-y-3 rounded-lg border bg-card p-4 shadow-sm">
      <p className="text-xs text-muted-foreground">{formatSubmittedAt(submittedAt)}</p>
      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
        <StatPair label="Questions" value={String(questionCount)} />
        <StatPair label="Correct" value={String(correct)} />
        <StatPair label="Incorrect" value={String(incorrect)} />
        <StatPair label="Ungraded" value={String(ungraded)} warn={ungraded > 0} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border bg-muted/20 px-4 py-3 text-center">
          <p className="text-xs text-muted-foreground">Score</p>
          <p className="text-2xl font-bold text-primary">{Math.round(percentage)}%</p>
        </div>
        <div className="rounded-md border bg-muted/20 px-4 py-3 text-center">
          <p className="text-xs text-muted-foreground">Passing grade</p>
          <p className="text-2xl font-bold text-foreground">{passingScore}%</p>
        </div>
      </div>
    </div>
  );
}

function StatPair({
  label,
  value,
  warn,
}: {
  label: string;
  value: string;
  warn?: boolean;
}) {
  return (
    <span>
      <span className="font-medium text-foreground">{label}:</span> {value}
      {warn ? <span className="ml-1 text-amber-700">●</span> : null}
    </span>
  );
}

function ExamQuestionReviewCard({
  answer,
  index,
  isPublished,
  highlightUngraded,
  grade,
  onGradeChange,
  onSaveEssay,
  isSaving,
}: {
  answer: ExamAnswerReview;
  index: number;
  isPublished: boolean;
  highlightUngraded: boolean;
  grade: { score: string; feedback: string };
  onGradeChange: (next: { score: string; feedback: string }) => void;
  onSaveEssay: () => Promise<void>;
  isSaving: boolean;
}) {
  const isPlaceholder = answer.id.startsWith('placeholder-');
  const isEssay = answer.questionType === QuestionType.ESSAY;
  const earned =
    isEssay && answer.manualScore != null
      ? answer.manualScore
      : isEssay
        ? answer.manualScore
        : answer.autoScore;
  const isUnmarked =
    highlightUngraded &&
    !isPublished &&
    isEssay &&
    answer.manualScore == null;

  const isFullyCorrect =
    !isEssay && answer.maxPoints > 0 && (answer.autoScore ?? 0) >= answer.maxPoints;

  return (
    <article
      className={cn(
        'rounded-lg border bg-card p-4 shadow-sm',
        isUnmarked && 'border-amber-400 ring-2 ring-amber-200/80',
      )}
    >
      <header className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">Question {index + 1}</span>
        <span>
          {earned ?? '—'}/{answer.maxPoints} pt
        </span>
        <span className="uppercase">{answer.questionType.replaceAll('_', ' ')}</span>
        {isUnmarked ? (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
            Unmarked
          </span>
        ) : isEssay ? (
          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-900">
            Essay
          </span>
        ) : isFullyCorrect ? (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
            Correct
          </span>
        ) : (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">
            Incorrect
          </span>
        )}
      </header>
      <h3 className="mt-2 text-sm font-semibold text-foreground">{answer.questionTitle}</h3>

      {isEssay ? (
        <>
          <div className="mt-3 rounded-md border bg-muted/20 px-3 py-2">
            <AssessmentRichText value={answer.textAnswer || '—'} />
          </div>
          {isPlaceholder ? null : (
          <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,120px)_minmax(0,1fr)_auto]">
            <div className="space-y-1.5">
              <Label htmlFor={`score-${answer.id}`}>Score</Label>
              <Input
                id={`score-${answer.id}`}
                type="number"
                min={0}
                max={answer.maxPoints}
                value={grade.score}
                disabled={isPublished}
                placeholder={`0–${answer.maxPoints}`}
                onChange={(event) =>
                  onGradeChange({ ...grade, score: event.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`feedback-${answer.id}`}>Feedback</Label>
              <Textarea
                id={`feedback-${answer.id}`}
                value={grade.feedback}
                disabled={isPublished}
                placeholder="Optional feedback…"
                onChange={(event) =>
                  onGradeChange({ ...grade, feedback: event.target.value })
                }
                rows={3}
              />
            </div>
            <div className="flex items-end">
              <Button type="button" disabled={isPublished || isSaving} onClick={onSaveEssay}>
                Save
              </Button>
            </div>
          </div>
          )}
        </>
      ) : null}

      {!isEssay && answer.options?.length ? (
        <ul className="mt-3 space-y-1.5">
          {answer.options.map((option) => (
            <li
              key={option.id}
              className={cn(
                'flex items-center gap-2 rounded-md border px-3 py-2 text-sm',
                option.wasSelected && option.isCorrect && 'border-emerald-300 bg-emerald-50',
                option.wasSelected && !option.isCorrect && 'border-red-300 bg-red-50',
                !option.wasSelected && option.isCorrect && 'border-emerald-200/60 bg-emerald-50/40',
              )}
            >
              <span
                className={cn(
                  'h-3.5 w-3.5 shrink-0 rounded-full border-2',
                  option.wasSelected ? 'border-primary bg-primary' : 'border-muted-foreground/40',
                )}
              />
              {option.text}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
