'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Clock, Loader2 } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  useExamAttemptResult,
  useMyExamAttempts,
  useStartExamAttempt,
  useSubmitExamAttempt,
} from '@/hooks/use-exam-attempt';
import { QuestionType } from '@/types/question';
import type {
  ExamAttemptStartPayload,
  ExamAttemptSummary,
  ExamLearnerQuestion,
  ExamPublishedResult,
  LearningExamContent,
} from '@/types/exam-attempt';
import {
  LearnerQuestionInput,
  isLearnerQuestionAnswered,
} from '@/components/quiz/learner-question-input';
import type { LearnerAnswerState } from '@/types/quiz-attempt';
import type { LearnerQuizQuestion } from '@/types/quiz-attempt';
import { AttemptSaveStatus as AttemptSaveStatusBadge } from '@/components/quiz/attempt-save-status';
import { AssessmentProgress } from '@/components/content/assessment-progress';
import { AssessmentRichText } from '@/components/quiz/assessment-rich-text';
import { LearnerContentSkeleton } from '@/components/learn/learner-skeleton';
import { useAttemptAutosave } from '@/hooks/use-attempt-autosave';
import { getStoredAuthState } from '@/lib/auth';
import { findAttemptAutosaveSnapshotByQuiz } from '@/lib/attempt-autosave-storage';
import {
  buildQuizSubmitAnswers,
  hydrateLearnerAnswerState,
  hydrateLearnerAnswerStateFromRecord,
  isLongTextType,
  mergeLearnerAnswerStates,
} from '@/utils/question-utils';
import { cn } from '@/lib/utils';
import { getExamAvailabilityBlockReason } from '@/lib/exam-attempt-access';
import {
  LearnerAssessmentOutcomeBanner,
  type LearnerAssessmentOutcome,
} from '@/components/learn/learner-assessment-outcome-banner';

interface ExamPlayerProps {
  examId: string;
  courseId: string;
  courseSlug?: string;
  contentId?: string;
  examMeta: LearningExamContent;
  title: string;
  description?: string | null;
  instructions?: string | null;
  isCompleted?: boolean;
  isFinalExam?: boolean;
  /** Prerequisite lock from the learn page (e.g. unfinished lessons). */
  externalBlockReason?: string | null;
  onContinue?: () => void;
  onProgressUpdated?: (progress: number) => void;
}

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function OptionControl({
  question,
  optionId,
  checked,
  onToggle,
  disabled,
}: {
  question: ExamLearnerQuestion;
  optionId: string;
  checked: boolean;
  onToggle: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const option = question.options.find((entry) => entry.id === optionId);
  if (!option) return null;

  const isMultiple = question.type === QuestionType.MULTIPLE_CHOICE;

  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition-colors',
        checked
          ? 'border-primary bg-primary/5'
          : 'border-border hover:border-primary/40 hover:bg-muted/30',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      {isMultiple ? (
        <Checkbox checked={checked} onCheckedChange={(value) => onToggle(value === true)} disabled={disabled} />
      ) : (
        <input
          type="radio"
          name={`question-${question.id}`}
          checked={checked}
          onChange={() => onToggle(true)}
          disabled={disabled}
          className="mt-1 h-4 w-4 accent-primary"
        />
      )}
      <span className="text-sm leading-relaxed text-foreground">{option.text}</span>
    </label>
  );
}

function ExamPublishedResultView({ result }: { result: ExamPublishedResult }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 border-y border-slate-200 py-5 sm:grid-cols-3 sm:gap-8">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Final score</p>
          <p className="mt-1 text-2xl font-semibold">
            {result.finalScore}/{result.maxScore}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Percentage</p>
          <p className="mt-1 text-2xl font-semibold">{result.percentage}%</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Result</p>
          <p
            className={cn(
              'mt-1 text-2xl font-semibold',
              result.passed ? 'text-emerald-600' : 'text-destructive',
            )}
          >
            {result.passed ? 'Passed' : 'Failed'}
          </p>
        </div>
      </div>

      {result.questions?.length ? (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Review</h3>
          {result.questions.map((question, index) => (
            <div key={question.id} className={cn('rounded-md border p-4 sm:p-5', question.earnedPoints >= question.points ? 'border-emerald-100 bg-emerald-50/60' : question.earnedPoints > 0 ? 'border-amber-100 bg-amber-50/60' : 'border-rose-100 bg-rose-50/50')}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Question {index + 1}
                  </p>
                  <p className="mt-1 font-medium">{question.title}</p>
                </div>
                <span className="text-xs font-semibold text-slate-600">
                  {question.earnedPoints}/{question.points} pts
                </span>
              </div>

              {isLongTextType(question.type as QuestionType) ? (
                <div className="mt-3 space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">Your answer</p>
                  <AssessmentRichText value={question.textAnswer || '—'} className="rounded-md border bg-muted/20 px-3 py-2" />
                  {question.feedback ? (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Feedback</p>
                      <p className="mt-1 text-sm">{question.feedback}</p>
                    </div>
                  ) : null}
                </div>
              ) : (
                <ul className="mt-3 space-y-2">
                  {question.options.map((option) => {
                    const selected = question.selectedOptionIds.includes(option.id);
                    const showCorrect = result.showCorrectAnswers && option.isCorrect;

                    return (
                      <li
                        key={option.id}
                        className={cn(
                          'rounded-md border bg-white px-3 py-2.5 text-sm',
                          selected
                            ? 'border-primary bg-primary/5'
                            : showCorrect
                              ? 'border-emerald-200 bg-emerald-50'
                              : 'border-border',
                        )}
                      >
                        {option.text}
                        {selected ? (
                          <span className="ml-2 text-xs uppercase tracking-wide opacity-70">
                            Your answer
                          </span>
                        ) : null}
                        {showCorrect && !selected ? (
                          <span className="ml-2 text-xs uppercase tracking-wide text-emerald-700">
                            Correct
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}

              {result.showCorrectAnswers && question.explanation ? (
                <p className="mt-3 text-sm text-muted-foreground">{question.explanation}</p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ExamPlayer({
  examId,
  courseId,
  courseSlug,
  contentId,
  examMeta,
  description,
  instructions,
  isCompleted,
  isFinalExam = false,
  externalBlockReason = null,
  onContinue,
}: ExamPlayerProps) {
  const reduceMotion = useReducedMotion();
  const { data: attemptHistory, isPending: isHistoryPending } = useMyExamAttempts(examId, courseId);
  const startAttempt = useStartExamAttempt(examId, courseId, courseSlug);
  const submitAttempt = useSubmitExamAttempt(examId, courseId, courseSlug);

  const publishedAttempts = useMemo(
    () =>
      (attemptHistory?.attempts ?? []).filter(
        (attempt: ExamAttemptSummary) => attempt.status === 'PUBLISHED',
      ),
    [attemptHistory?.attempts],
  );
  const publishedAttempt = publishedAttempts[0];
  const bestPublishedAttemptId = useMemo(() => {
    const scored = publishedAttempts.filter(
      (attempt: ExamAttemptSummary) => attempt.percentage != null,
    );
    if (!scored.length) return publishedAttempts[0]?.id ?? null;
    return scored.reduce((best: ExamAttemptSummary, attempt: ExamAttemptSummary) =>
      (attempt.percentage ?? -1) > (best.percentage ?? -1) ? attempt : best,
    ).id;
  }, [publishedAttempts]);
  const awaitingReviewAttempt = attemptHistory?.attempts.find((attempt: ExamAttemptSummary) =>
    ['SUBMITTED', 'PENDING_MANUAL_REVIEW', 'GRADED'].includes(attempt.status),
  );

  const [phase, setPhase] = useState<'intro' | 'attempt' | 'submitted' | 'published'>('intro');
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [attemptData, setAttemptData] = useState<ExamAttemptStartPayload | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answerState, setAnswerState] = useState<LearnerAnswerState>({
    optionIds: {},
    textAnswers: {},
    textResponses: {},
  });
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [saveRevision, setSaveRevision] = useState(0);
  const learnerUserId = getStoredAuthState()?.user.id ?? '';

  const resultAttemptId =
    selectedAttemptId ?? bestPublishedAttemptId ?? publishedAttempt?.id ?? '';
  const { data: publishedResult, isPending: isResultPending } = useExamAttemptResult(
    examId,
    resultAttemptId,
    courseId,
    Boolean(resultAttemptId) && (phase === 'published' || publishedAttempts.length > 0),
  );

  const attemptsRemaining = attemptHistory?.attemptsRemaining ?? examMeta.maxAttempts;
  const availabilityBlockReason = getExamAvailabilityBlockReason(examMeta);
  const hasPassedExam =
    publishedAttempts.some((attempt: ExamAttemptSummary) => attempt.passed === true) ||
    (publishedResult && 'passed' in publishedResult && publishedResult.passed === true) ||
    isCompleted === true;
  const canRetryAfterFail = Boolean(
    publishedAttempts.length > 0 &&
      !hasPassedExam &&
      attemptsRemaining > 0 &&
      !awaitingReviewAttempt &&
      !availabilityBlockReason &&
      !externalBlockReason,
  );
  const examOutcome = useMemo((): LearnerAssessmentOutcome | null => {
    if (phase === 'attempt') return null;
    if (hasPassedExam) return 'passed';
    if (isCompleted && hasPassedExam) return 'completed';
    if (awaitingReviewAttempt && !hasPassedExam) return 'under-review';
    if (canRetryAfterFail) return 'failed-retry';
    if (
      publishedAttempts.length > 0 &&
      !hasPassedExam &&
      attemptsRemaining <= 0 &&
      !awaitingReviewAttempt
    ) {
      return 'failed-exhausted';
    }
    return null;
  }, [
    awaitingReviewAttempt,
    attemptsRemaining,
    canRetryAfterFail,
    hasPassedExam,
    isCompleted,
    phase,
    publishedAttempts.length,
  ]);
  const attemptBlockReason = useMemo(() => {
    if (attemptHistory?.inProgressAttemptId) return null;
    if (externalBlockReason) return externalBlockReason;
    if (availabilityBlockReason) return availabilityBlockReason;
    if (hasPassedExam) {
      return isFinalExam
        ? 'You have already passed the final exam. No further attempts are needed.'
        : 'You have already passed this exam. No further attempts are needed.';
    }
    if (awaitingReviewAttempt) {
      return 'Your exam submission is under review by the lecturer. You cannot start another attempt until results are published.';
    }
    if (attemptsRemaining <= 0) {
      return 'You have used all available attempts for this exam.';
    }
    return null;
  }, [
    attemptHistory?.inProgressAttemptId,
    externalBlockReason,
    availabilityBlockReason,
    hasPassedExam,
    isFinalExam,
    awaitingReviewAttempt,
    attemptsRemaining,
  ]);
  const canStart =
    !attemptBlockReason || Boolean(attemptHistory?.inProgressAttemptId);
  const questions = attemptData?.questions ?? [];
  const currentQuestion = questions[currentIndex] ?? null;

  useEffect(() => {
    if (isHistoryPending) return;

    if (awaitingReviewAttempt) {
      setPhase('submitted');
      setSubmitMessage(
        'Your exam submission is under review by the lecturer. You cannot start another attempt until results are published.',
      );
      return;
    }

    if (publishedAttempt && hasPassedExam) {
      setPhase('published');
      return;
    }

    if (publishedAttempt && attemptsRemaining === 0) {
      setPhase('published');
      return;
    }

    if (externalBlockReason || availabilityBlockReason) {
      setPhase('intro');
      return;
    }

    if (publishedAttempt && canRetryAfterFail) {
      setPhase((current) => (current === 'attempt' ? current : 'published'));
      return;
    }

    setPhase((current) => {
      if (current === 'published' || current === 'submitted' || current === 'attempt') {
        return current;
      }
      return 'intro';
    });
  }, [
    isHistoryPending,
    publishedAttempt,
    awaitingReviewAttempt,
    hasPassedExam,
    attemptsRemaining,
    canRetryAfterFail,
    externalBlockReason,
    availabilityBlockReason,
  ]);

  useEffect(() => {
    if (!attemptData?.timeLimitMinutes || phase !== 'attempt') {
      setRemainingSeconds(null);
      return;
    }

    const limitMs = attemptData.timeLimitMinutes * 60 * 1000;
    const startedAt = new Date(attemptData.startedAt).getTime();

    const tick = () => {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, Math.ceil((limitMs - elapsed) / 1000));
      setRemainingSeconds(remaining);
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [attemptData, phase]);

  const learnerQuestions = questions as LearnerQuizQuestion[];

  const allAnswered = useMemo(
    () => learnerQuestions.every((question) => isLearnerQuestionAnswered(question, answerState)),
    [answerState, learnerQuestions],
  );

  const currentQuestionAnswered = currentQuestion
    ? isLearnerQuestionAnswered(currentQuestion as LearnerQuizQuestion, answerState)
    : false;

  const { status: autosaveStatus, lastSavedAt, flushNow, clearSnapshot } = useAttemptAutosave({
    enabled: phase === 'attempt' && Boolean(attemptData?.attemptId),
    kind: 'exam',
    assessmentId: examId,
    courseId,
    userId: learnerUserId,
    attemptId: attemptData?.attemptId ?? null,
    saveRevision,
    onSaveRevisionChange: setSaveRevision,
    questions: learnerQuestions,
    answerState,
    currentQuestionIndex: currentIndex,
    remainingSeconds,
  });

  const handleStart = async () => {
    try {
      const response = await startAttempt.mutateAsync();
      const data = response.data;
      let restoredState = hydrateLearnerAnswerState(data.savedAnswers ?? []);
      const localSnapshot =
        learnerUserId
          ? await findAttemptAutosaveSnapshotByQuiz(examId, learnerUserId)
          : null;
      if (localSnapshot && localSnapshot.attemptId === data.attemptId) {
        restoredState = mergeLearnerAnswerStates(
          restoredState,
          hydrateLearnerAnswerStateFromRecord(localSnapshot.answers),
        );
      }
      setAttemptData(data);
      setAnswerState(restoredState);
      setCurrentIndex(
        localSnapshot?.attemptId === data.attemptId
          ? (localSnapshot.currentQuestionIndex ?? data.currentQuestionIndex ?? 0)
          : (data.currentQuestionIndex ?? 0),
      );
      setSaveRevision(data.saveRevision ?? 0);
      setSubmitMessage(null);
      setSelectedAttemptId(null);
      setPhase('attempt');
    } catch {
      // handled in hook
    }
  };

  const handleSubmit = async (autoFromTimer = false) => {
    if (!attemptData) return;
    if (!autoFromTimer && !allAnswered) return;

    const payload = {
      attemptId: attemptData.attemptId,
      answers: buildQuizSubmitAnswers(learnerQuestions, answerState),
    };

    try {
      await flushNow();
      const response = await submitAttempt.mutateAsync(payload);
      await clearSnapshot();
      setSubmitMessage(
        response.data.message ||
          'Your exam has been submitted successfully and is awaiting instructor review.',
      );
      setPhase('submitted');
    } catch {
      // handled in hook
    }
  };

  useEffect(() => {
    if (phase !== 'attempt' || remainingSeconds !== 0 || submitAttempt.isPending) {
      return;
    }
    void handleSubmit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds, phase]);

  if (isHistoryPending || (phase === 'published' && isResultPending)) {
    return <LearnerContentSkeleton />;
  }

  if (phase === 'submitted') {
    return (
      <div className="space-y-6">
        {isFinalExam ? (
          <span className="inline-flex rounded-md bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
            Course Final Exam
          </span>
        ) : null}
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-6 py-8 text-center dark:border-amber-800/40 dark:bg-amber-950/30">
          <ClipboardList className="mx-auto h-8 w-8 text-amber-700 dark:text-amber-400" />
          <p className="mt-3 text-sm font-semibold text-amber-950 dark:text-amber-100">
            Exam attempt unavailable
          </p>
          <p className="mt-2 text-sm text-amber-900/90 dark:text-amber-100/90">
            {submitMessage ||
              'Your exam submission is under review by the lecturer. You cannot start another attempt until results are published.'}
          </p>
        </div>
        <Button type="button" onClick={onContinue}>
          Continue Learning
        </Button>
      </div>
    );
  }

  if (phase === 'published' && publishedResult && 'finalScore' in publishedResult) {
    return (
      <div className="space-y-6">
        {isFinalExam ? (
          <span className="inline-flex rounded-md bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
            Course Final Exam
          </span>
        ) : null}

        {publishedAttempts.length > 0 ? (
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Your marks</h3>
              {bestPublishedAttemptId ? (
                <p className="text-xs text-muted-foreground">
                  Highest published mark is highlighted
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              {publishedAttempts.map((attempt: ExamAttemptSummary, index: number) => {
                const isBest = attempt.id === bestPublishedAttemptId;
                const isSelected = attempt.id === resultAttemptId;
                return (
                  <button
                    key={attempt.id}
                    type="button"
                    onClick={() => setSelectedAttemptId(attempt.id)}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-left transition-colors hover:bg-muted/40',
                      isBest ? 'border-emerald-300 bg-emerald-50/60' : 'border-border',
                      isSelected && 'ring-2 ring-primary/30',
                    )}
                  >
                    <div>
                      <p className="text-sm font-medium">
                        Attempt {publishedAttempts.length - index}
                        {isBest ? ' · Best' : ''}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {attempt.publishedAt
                          ? new Date(attempt.publishedAt).toLocaleString()
                          : attempt.submittedAt
                            ? new Date(attempt.submittedAt).toLocaleString()
                            : 'Published'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={cn(
                          'text-sm font-semibold',
                          attempt.passed ? 'text-emerald-600' : 'text-destructive',
                        )}
                      >
                        {attempt.percentage != null ? `${attempt.percentage}%` : '—'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {attempt.passed ? 'Passed' : 'Failed'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <ExamPublishedResultView result={publishedResult as ExamPublishedResult} />
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSelectedAttemptId(null);
              setPhase('intro');
            }}
          >
            Back to overview
          </Button>
          {canRetryAfterFail ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSelectedAttemptId(null);
                setPhase('intro');
              }}
              disabled={startAttempt.isPending}
            >
              Try Again ({attemptsRemaining} left)
            </Button>
          ) : null}
          <Button type="button" onClick={onContinue}>
            Continue Learning
          </Button>
        </div>
      </div>
    );
  }

  if (phase === 'intro') {
    return (
      <div className="space-y-6">
        <div
          className={cn(
            'rounded-lg border px-5 py-4',
            isFinalExam
              ? 'border-amber-300 bg-amber-50 dark:border-amber-800/50 dark:bg-amber-950/30'
              : 'border-rose-200 bg-rose-50 dark:border-rose-900/40 dark:bg-rose-950/20',
          )}
        >
          <div className="flex items-start gap-3">
            <ClipboardList
              className={cn(
                'mt-0.5 h-5 w-5',
                isFinalExam ? 'text-amber-700 dark:text-amber-400' : 'text-rose-600',
              )}
            />
            <div className="min-w-0 flex-1">
              {isFinalExam ? (
                <span className="mb-1 inline-flex rounded-md bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                  Course Final Exam
                </span>
              ) : null}
              <h3 className="font-semibold text-foreground">{isFinalExam ? 'Final exam' : 'Exam'}</h3>
              {description ? (
                <p className="mt-1 text-sm text-muted-foreground">{description}</p>
              ) : null}
            </div>
          </div>
        </div>

        {examOutcome ? (
          <LearnerAssessmentOutcomeBanner
            kind="exam"
            outcome={examOutcome}
            courseSlug={courseSlug}
            contentId={contentId}
            attemptsRemaining={attemptsRemaining}
            onRetry={
              examOutcome === 'failed-retry'
                ? () => {
                    void handleStart();
                  }
                : undefined
            }
          />
        ) : null}

        <div className="grid gap-4 border-y border-slate-200 py-5 sm:grid-cols-2">
          <p className="text-sm">
            <span className="font-medium">Passing score:</span> {examMeta.passingScore}%
          </p>
          <p className="text-sm">
            <span className="font-medium">Attempts remaining:</span> {attemptsRemaining} /{' '}
            {examMeta.maxAttempts}
          </p>
          <p className="text-sm">
            <span className="font-medium">Time limit:</span>{' '}
            {examMeta.timeLimitMinutes ? `${examMeta.timeLimitMinutes} minutes` : 'None'}
          </p>
          {examMeta.availableFrom || examMeta.availableTo ? (
            <p className="text-sm sm:col-span-2">
              <span className="font-medium">Availability:</span>{' '}
              {examMeta.availableFrom
                ? `Opens ${new Date(examMeta.availableFrom).toLocaleString()}`
                : 'Open now'}
              {examMeta.availableTo
                ? ` · Closes ${new Date(examMeta.availableTo).toLocaleString()}`
                : ''}
            </p>
          ) : null}
          {hasPassedExam ? (
            <p className="text-sm font-medium text-emerald-600">You have passed this exam.</p>
          ) : null}
        </div>

        {publishedAttempts.length > 0 ? (
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Your marks</h3>
              {!canStart && attemptsRemaining <= 0 ? (
                <p className="text-xs text-muted-foreground">
                  No attempts left · tap an attempt for details
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              {publishedAttempts.map((attempt: ExamAttemptSummary, index: number) => {
                const isBest = attempt.id === bestPublishedAttemptId;
                return (
                  <button
                    key={attempt.id}
                    type="button"
                    onClick={() => {
                      setSelectedAttemptId(attempt.id);
                      setPhase('published');
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-left transition-colors hover:bg-muted/40',
                      isBest ? 'border-emerald-300 bg-emerald-50/60' : 'border-border',
                    )}
                  >
                    <div>
                      <p className="text-sm font-medium">
                        Attempt {publishedAttempts.length - index}
                        {isBest ? ' · Best' : ''}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {attempt.publishedAt
                          ? new Date(attempt.publishedAt).toLocaleString()
                          : 'Published'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={cn(
                          'text-sm font-semibold',
                          attempt.passed ? 'text-emerald-600' : 'text-destructive',
                        )}
                      >
                        {attempt.percentage != null ? `${attempt.percentage}%` : '—'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {attempt.passed ? 'Passed' : 'Failed'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {instructions ? (
          <AssessmentRichText value={instructions} className="rounded-lg border px-4 py-3 text-muted-foreground" />
        ) : null}

        {attemptHistory?.inProgressAttemptId && !attemptBlockReason ? (
          <p className="text-sm text-muted-foreground">
            You have an attempt in progress. Starting will resume it.
          </p>
        ) : null}

        {attemptBlockReason && !examOutcome ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-100">
            <p className="font-semibold">Exam attempt unavailable</p>
            <p className="mt-1 leading-relaxed">{attemptBlockReason}</p>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3">
          {canStart ? (
            <Button
              type="button"
              onClick={handleStart}
              disabled={startAttempt.isPending}
              className="min-w-[160px]"
            >
              {startAttempt.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : attemptHistory?.inProgressAttemptId ? (
                'Resume Exam'
              ) : attemptHistory?.attemptsUsed ? (
                `Try Again (${attemptsRemaining} left)`
              ) : (
                'Start Exam'
              )}
            </Button>
          ) : null}
          {hasPassedExam || Boolean(attemptHistory?.attemptsUsed) || attemptBlockReason ? (
            <Button type="button" variant={canStart ? 'outline' : 'default'} onClick={onContinue}>
              Continue Learning
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AssessmentProgress current={currentIndex + 1} total={questions.length}>
          <AttemptSaveStatusBadge status={autosaveStatus} lastSavedAt={lastSavedAt} />
          {remainingSeconds !== null ? (
            <div className="flex items-center gap-2 text-sm font-medium">
              <Clock className="h-4 w-4" />
              {formatDuration(remainingSeconds)}
            </div>
          ) : null}
      </AssessmentProgress>

      {currentQuestion ? (
        <motion.div key={currentQuestion.id} initial={reduceMotion ? false : { opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }} className="space-y-6 py-2">
          {currentQuestion.section && <div className="border-b pb-3 text-sm font-semibold text-muted-foreground">{currentQuestion.section.title}</div>}
          <div>
            <p className="inline-flex items-center rounded bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {currentQuestion.points} point{currentQuestion.points === 1 ? '' : 's'}
            </p>
            {currentQuestion.type === QuestionType.FILL_BLANKS ? (
              currentQuestion.instructions ? (
                <AssessmentRichText value={currentQuestion.instructions} className="mt-1 text-muted-foreground" />
              ) : null
            ) : (
              <>
                <h3 className="mt-2 text-xl font-semibold leading-relaxed text-slate-900">{currentQuestion.title}</h3>
                {currentQuestion.instructions ? (
                  <AssessmentRichText value={currentQuestion.instructions} className="mt-2 text-muted-foreground" />
                ) : null}
              </>
            )}
          </div>

          <LearnerQuestionInput
            question={currentQuestion as LearnerQuizQuestion}
            state={answerState}
            onStateChange={setAnswerState}
            disabled={submitAttempt.isPending}
          />
        </motion.div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))}
          disabled={currentIndex === 0 || submitAttempt.isPending}
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Previous
        </Button>

        {currentIndex < questions.length - 1 ? (
          <Button
            type="button"
            onClick={() => setCurrentIndex((index) => Math.min(questions.length - 1, index + 1))}
            disabled={!currentQuestionAnswered || submitAttempt.isPending}
          >
            Next
            <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => void handleSubmit(false)}
            disabled={!allAnswered || submitAttempt.isPending}
          >
            {submitAttempt.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <CheckCircle2 className="mr-1 h-4 w-4" />
                Submit Exam
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
