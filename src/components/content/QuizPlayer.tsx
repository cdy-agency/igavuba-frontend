'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Clock, Loader2 } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  useMyQuizAttempts,
  useQuizAttemptResult,
  useStartQuizAttempt,
  useSubmitQuizAttempt,
} from '@/hooks/use-quiz-attempt';
import { QuestionType } from '@/types/question';
import type {
  LearnerQuizQuestion,
  LearningQuizContent,
  QuizAttemptStartPayload,
  QuizAttemptSummary,
  QuizSubmitResult,
} from '@/types/quiz-attempt';
import {
  LearnerQuestionInput,
  isLearnerQuestionAnswered,
} from '@/components/quiz/learner-question-input';
import { fillBlankTitleForDisplay } from '@/components/quiz/questions/fill-blanks-question';
import type { LearnerAnswerState } from '@/types/quiz-attempt';
import { AttemptSaveStatus as AttemptSaveStatusBadge } from '@/components/quiz/attempt-save-status';
import { AssessmentProgress } from '@/components/content/assessment-progress';
import { AssessmentRichText } from '@/components/quiz/assessment-rich-text';
import { LearnerContentSkeleton } from '@/components/learn/learner-skeleton';
import { AssessmentFooter } from '@/components/learn/assessment-footer';
import { useAttemptAutosave } from '@/hooks/use-attempt-autosave';
import { getStoredAuthState } from '@/lib/auth';
import { findAttemptAutosaveSnapshotByQuiz } from '@/lib/attempt-autosave-storage';
import {
  buildQuizSubmitAnswers,
  hydrateLearnerAnswerState,
  hydrateLearnerAnswerStateFromRecord,
  mergeLearnerAnswerStates,
} from '@/utils/question-utils';
import { cn } from '@/lib/utils';
import {
  formatQuizAttemptsCap,
  isUnlimitedQuizAttempts,
} from '@/lib/quiz-utils';
import {
  LearnerAssessmentOutcomeBanner,
  type LearnerAssessmentOutcome,
} from '@/components/learn/learner-assessment-outcome-banner';

interface QuizPlayerProps {
  quizId: string;
  courseId: string;
  courseSlug?: string;
  contentId: string;
  moduleId?: string;
  quizMeta: LearningQuizContent;
  title: string;
  description?: string | null;
  instructions?: string | null;
  isCompleted?: boolean;
  onContinue?: () => void;
  onPrevious?: () => void;
  footerTarget?: HTMLElement | null;
  onProgressUpdated?: (progress: number) => void;
}

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function getQuestionFeedback(question: LearnerQuizQuestion) {
  const earned = question.earnedPoints ?? 0;
  const total = question.points;

  if (question.requiresManualGrading) {
    return {
      label: 'Not automatically graded',
      detail: 'This response is not included in the automatic score.',
      className: 'border-amber-200 bg-amber-50 text-amber-900',
    };
  }

  if (question.gradingUnavailable) {
    return {
      label: 'Unable to grade',
      detail: 'This question needs attention from the course instructor.',
      className: 'border-amber-200 bg-amber-50 text-amber-900',
    };
  }

  if (question.type === QuestionType.MATCHING && question.totalCorrectOptions) {
    const correct = question.correctSelections ?? 0;
    const totalPairs = question.totalCorrectOptions;
    const count = `${correct} of ${totalPairs} pairs correct`;
    if (earned > 0 && earned < total) {
      return {
        label: 'Partially correct',
        detail: `${count} · earned ${earned}/${total} points`,
        className: 'border-amber-200 bg-amber-50 text-amber-900',
      };
    }
    if (earned === 0 && correct > 0 && question.allowPartialCredit === false) {
      return {
        label: 'Incorrect',
        detail: `${count} · earned 0/${total} points (partial credit is off)`,
        className: 'border-destructive/30 bg-destructive/5 text-destructive',
      };
    }
  }

  if (earned >= total) {
    return {
      label: 'Correct',
      detail: `Earned ${earned}/${total} point${total === 1 ? '' : 's'}`,
      className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    };
  }

  if (earned > 0) {
    const partialDetail =
      question.type === QuestionType.MULTIPLE_CHOICE &&
      question.correctSelections != null &&
      question.totalCorrectOptions
        ? `You selected ${question.correctSelections} of ${question.totalCorrectOptions} correct answer${question.totalCorrectOptions === 1 ? '' : 's'} · ${earned}/${total} point${total === 1 ? '' : 's'}`
        : `Earned ${earned}/${total} point${total === 1 ? '' : 's'}`;

    return {
      label: 'Partially correct',
      detail: partialDetail,
      className: 'border-amber-200 bg-amber-50 text-amber-900',
    };
  }

  return {
    label: 'Incorrect',
    detail: `Earned 0/${total} point${total === 1 ? '' : 's'}`,
    className: 'border-destructive/30 bg-destructive/5 text-destructive',
  };
}

function QuestionAnswerReview({ question }: { question: LearnerQuizQuestion }) {
  if (question.options.length) return null;

  let answers: string[] = [];
  const response = question.textResponse;

  if (question.type === QuestionType.MATCHING && question.matching && response && typeof response === 'object' && !Array.isArray(response)) {
    const mapping = response as Record<string, unknown>;
    const rightItems = new Map(question.matching.rightItems.map((item) => [item.id, item.text]));
    answers = question.matching.leftItems.map((item) => {
      const selected = mapping[item.id];
      return `${item.text}: ${typeof selected === 'string' ? rightItems.get(selected) ?? 'Unavailable' : 'No answer'}`;
    });
  } else if (question.type === QuestionType.FILE_UPLOAD && Array.isArray(response)) {
    answers = response.map((file: unknown) =>
      file && typeof file === 'object' && 'fileName' in file && typeof file.fileName === 'string'
        ? file.fileName : 'Submitted file',
    );
  } else if (Array.isArray(response)) {
    answers = response.map((value, index) => `Blank ${index + 1}: ${typeof value === 'string' && value.trim() ? value : 'No answer'}`);
  } else if (typeof response === 'string' || typeof response === 'number') {
    answers = [String(response)];
  } else if (question.textAnswer?.trim()) {
    answers = [question.textAnswer.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim()];
  }

  return (
    <div className="mt-3 text-sm text-foreground">
      <p className="font-semibold">Your answer</p>
      {answers.length ? answers.map((answer, index) => (
        <p key={index} className="mt-1 whitespace-pre-wrap break-words">{answer}</p>
      )) : <p className="mt-1 text-muted-foreground">No answer recorded</p>}
    </div>
  );
}

function getOptionReviewClass(
  option: LearnerQuizQuestion['options'][number],
  showCorrectAnswers: boolean,
) {
  if (option.wasSelected) {
    return option.selectionCorrect
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : 'border-destructive/30 bg-destructive/5 text-destructive';
  }

  if (showCorrectAnswers && option.isCorrect) {
    return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  }

  return 'border-border bg-background text-foreground';
}

function OptionControl({
  question,
  optionId,
  checked,
  onToggle,
  disabled,
}: {
  question: LearnerQuizQuestion;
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

function QuizResultView({
  result,
  showCorrectAnswers,
  hiddenMessage,
}: {
  result: QuizSubmitResult | null;
  showCorrectAnswers: boolean;
  hiddenMessage?: string;
}) {
  if (hiddenMessage) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-muted/20 px-6 py-8 text-center">
        <p className="text-sm text-muted-foreground">{hiddenMessage}</p>
      </div>
    );
  }

  if (!result) return null;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-5 border-y border-slate-200 py-5 sm:grid-cols-3 sm:gap-8">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Score</p>
          <p className="mt-1 text-2xl font-semibold">
            {result.score}/{result.totalPoints}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Percentage</p>
          <p className="mt-1 text-2xl font-semibold">{result.percentage}%</p>
          {result.usedBestScore ? (
            <p className="mt-1 text-xs text-muted-foreground">Best score across all attempts</p>
          ) : null}
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Result</p>
          <p
            className={cn(
              'mt-1 text-2xl font-semibold',
              result.passed ? 'text-emerald-600' : 'text-destructive',
            )}
          >
            {result.passed ? 'Passed' : 'Failed'}{result.timeLimitExceeded ? ' (Time expired)' : ''}
          </p>
        </div>
      </div>

      {result.result?.questions?.length ? (
        <div className="space-y-4">
          <h3 className="pb-1 text-lg font-semibold text-slate-900">Review your answers</h3>
          {result.result.questions.map((question, index) => {
            const feedback = getQuestionFeedback(question);

            return (
              <div
                key={question.id}
                className={cn(
                  'rounded-md border p-4 sm:p-5',
                  question.requiresManualGrading || question.gradingUnavailable
                    ? 'border-amber-100 bg-amber-50/60'
                    : (question.earnedPoints ?? 0) >= question.points
                      ? 'border-emerald-100 bg-emerald-50/60'
                      : (question.earnedPoints ?? 0) > 0
                        ? 'border-amber-100 bg-amber-50/60'
                        : 'border-rose-100 bg-rose-50/50',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-600">Question {index + 1}</p>
                    <span className={cn('text-xs font-semibold', feedback.label === 'Correct' ? 'text-emerald-700' : feedback.label === 'Incorrect' ? 'text-rose-700' : 'text-amber-800')}>
                      {feedback.label}
                    </span>
                </div>
                    <p className="mt-2 text-[15px] font-medium leading-relaxed text-slate-900">
                      {question.type === QuestionType.FILL_BLANKS
                        ? fillBlankTitleForDisplay(question.title)
                        : question.title}
                    </p>
                <QuestionAnswerReview question={question} />
                <ul className="mt-3 space-y-2">
                  {question.options.map((option) => {
                    const optionClass = getOptionReviewClass(option, showCorrectAnswers);

                    return (
                      <li
                        key={option.id}
                        className={cn('rounded-md border px-3 py-2.5 text-sm', optionClass)}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn('flex h-4 w-4 shrink-0 items-center justify-center rounded-full border', option.wasSelected ? 'border-current' : 'border-slate-300')} aria-hidden>{option.wasSelected ? <span className="h-2 w-2 rounded-full bg-current" /> : null}</span>
                          <span>{option.text}</span>
                          {option.wasSelected ? (
                            <span className="text-xs font-medium uppercase tracking-wide opacity-80">
                              {option.selectionCorrect ? 'Your answer · Correct' : 'Your answer · Wrong'}
                            </span>
                          ) : showCorrectAnswers && option.isCorrect ? (
                            <span className="text-xs font-medium uppercase tracking-wide opacity-80">
                              Correct answer
                            </span>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {question.options.some((option) => option.wasSelected) ? (
                  <p className="mt-3 text-sm font-medium text-slate-700">Your answer: {question.options.filter((option) => option.wasSelected).map((option) => option.text).join(', ')}</p>
                ) : null}
                <p className="mt-2 text-xs text-slate-500">{feedback.detail}</p>
                {showCorrectAnswers && question.explanation ? (
                  <p className="mt-3 text-sm text-muted-foreground">{question.explanation}</p>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function QuizPlayer({
  quizId,
  courseId,
  courseSlug,
  contentId,
  quizMeta,
  description,
  instructions,
  isCompleted,
  onContinue,
  onPrevious,
  footerTarget,
  onProgressUpdated,
}: QuizPlayerProps) {
  const reduceMotion = useReducedMotion();
  const { data: attemptHistory, isPending: isHistoryPending } = useMyQuizAttempts(
    quizId,
    courseId,
  );
  const startAttempt = useStartQuizAttempt(quizId, courseId, courseSlug);
  const submitAttempt = useSubmitQuizAttempt(quizId, courseId, courseSlug);

  const [phase, setPhase] = useState<'intro' | 'attempt' | 'result'>('intro');
  const [attemptData, setAttemptData] = useState<QuizAttemptStartPayload | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answerState, setAnswerState] = useState<LearnerAnswerState>({
    optionIds: {},
    textAnswers: {},
    textResponses: {},
  });
  const [submitResult, setSubmitResult] = useState<QuizSubmitResult | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [saveRevision, setSaveRevision] = useState(0);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [expiredSubmitFailed, setExpiredSubmitFailed] = useState(false);
  const submittingRef = useRef(false);
  const learnerUserId = getStoredAuthState()?.user.id ?? '';
  const timeExpired = Boolean(
    phase === 'attempt' &&
      attemptData?.timeLimitMinutes &&
      (remainingSeconds === 0 ||
        Date.now() >= new Date(attemptData.startedAt).getTime() + attemptData.timeLimitMinutes * 60_000),
  );

  const attemptsCap = attemptHistory?.maxAttempts ?? quizMeta.maxAttempts;
  const unlimitedAttempts = isUnlimitedQuizAttempts(attemptsCap);
  const attemptsRemaining =
    submitResult?.attemptsRemaining ??
    attemptHistory?.attemptsRemaining ??
    (unlimitedAttempts ? attemptsCap : quizMeta.maxAttempts);
  const hasPassed =
    submitResult?.passed === true ||
    attemptHistory?.bestPassed === true ||
    isCompleted === true;
  const canAttempt = attemptsRemaining > 0 && !hasPassed;
  const inProgressAttempt = attemptHistory?.attempts.find(
    (attempt: QuizAttemptSummary) => attempt.inProgress,
  );
  const canStart = Boolean(inProgressAttempt) || canAttempt;
  const submittedAttempts = useMemo(
    () =>
      (attemptHistory?.attempts ?? []).filter(
        (attempt: QuizAttemptSummary) => !attempt.inProgress && attempt.submittedAt,
      ),
    [attemptHistory?.attempts],
  );
  const hasFailedAttempt = submittedAttempts.length > 0 && !hasPassed;
  const quizOutcome = useMemo((): LearnerAssessmentOutcome | null => {
    if (hasPassed) return 'passed';
    if (isCompleted && !hasFailedAttempt) return 'completed';
    if (phase === 'attempt' || inProgressAttempt) return null;
    if (hasFailedAttempt && canAttempt) return 'failed-retry';
    if (hasFailedAttempt && !canAttempt) return 'failed-exhausted';
    return null;
  }, [
    canAttempt,
    hasFailedAttempt,
    hasPassed,
    inProgressAttempt,
    isCompleted,
    phase,
  ]);
  const bestAttemptId = useMemo(() => {
    if (!submittedAttempts.length) return null;
    return submittedAttempts.reduce((best: QuizAttemptSummary, attempt: QuizAttemptSummary) =>
      attempt.percentage > best.percentage ? attempt : best,
    ).id;
  }, [submittedAttempts]);
  const showAttemptHistory = submittedAttempts.length > 0;
  const { data: selectedAttemptResult, isPending: isSelectedAttemptPending } =
    useQuizAttemptResult(quizId, selectedAttemptId ?? '', courseId, Boolean(selectedAttemptId));

  const questions = attemptData?.questions ?? [];
  const currentQuestion = questions[currentIndex] ?? null;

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

  useEffect(() => {
    if (phase !== 'attempt' || remainingSeconds !== 0 || submitAttempt.isPending) {
      return;
    }
    void handleSubmit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds, phase]);

  const allAnswered = useMemo(
    () => questions.every((question) => isLearnerQuestionAnswered(question, answerState)),
    [answerState, questions],
  );

  const currentQuestionAnswered = currentQuestion
    ? isLearnerQuestionAnswered(currentQuestion, answerState)
    : false;

  const { status: autosaveStatus, lastSavedAt, flushNow, clearSnapshot } = useAttemptAutosave({
    enabled: phase === 'attempt' && Boolean(attemptData?.attemptId) && !timeExpired,
    kind: 'quiz',
    assessmentId: quizId,
    courseId,
    userId: learnerUserId,
    attemptId: attemptData?.attemptId ?? null,
    saveRevision,
    onSaveRevisionChange: setSaveRevision,
    questions,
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
          ? await findAttemptAutosaveSnapshotByQuiz(quizId, learnerUserId)
          : null;
      if (localSnapshot && localSnapshot.attemptId === data.attemptId) {
        restoredState = mergeLearnerAnswerStates(
          restoredState,
          hydrateLearnerAnswerStateFromRecord(localSnapshot.answers),
        );
      }
      setAttemptData(data);
      setRemainingSeconds(null);
      setAnswerState(restoredState);
      setCurrentIndex(
        localSnapshot?.attemptId === data.attemptId
          ? (localSnapshot.currentQuestionIndex ?? data.currentQuestionIndex ?? 0)
          : (data.currentQuestionIndex ?? 0),
      );
      setSaveRevision(data.saveRevision ?? 0);
      setExpiredSubmitFailed(false);
      setSubmitResult(null);
      setSelectedAttemptId(null);
      setPhase('attempt');
    } catch {
      // toast handled in hook
    }
  };

  const historicalResult = useMemo((): QuizSubmitResult | null => {
    if (!selectedAttemptResult) return null;
    const totalPoints =
      selectedAttemptResult.totalPoints ??
      selectedAttemptResult.result?.questions?.reduce(
        (sum: number, question: LearnerQuizQuestion) => sum + (question.points ?? 0),
        0,
      ) ??
      0;

    return {
      attemptId: selectedAttemptResult.attemptId,
      quizId: selectedAttemptResult.quizId ?? quizId,
      contentId: selectedAttemptResult.contentId ?? contentId,
      courseId: selectedAttemptResult.courseId ?? courseId,
      score: selectedAttemptResult.score ?? 0,
      totalPoints,
      percentage: selectedAttemptResult.percentage ?? 0,
      passed: Boolean(selectedAttemptResult.passed),
      timeLimitExceeded: Boolean(selectedAttemptResult.timeLimitExceeded),
      attemptsUsed: selectedAttemptResult.attemptsUsed ?? attemptHistory?.attemptsUsed ?? 0,
      attemptsRemaining:
        selectedAttemptResult.attemptsRemaining ??
        attemptHistory?.attemptsRemaining ??
        quizMeta.maxAttempts,
      markedComplete: Boolean(selectedAttemptResult.markedComplete),
      usedBestScore: selectedAttemptResult.attemptId === bestAttemptId,
      showResults: selectedAttemptResult.showResults ?? !selectedAttemptResult.message,
      showCorrectAnswers: Boolean(selectedAttemptResult.showCorrectAnswers),
      message: selectedAttemptResult.message,
      result: selectedAttemptResult.result,
    };
  }, [
    selectedAttemptResult,
    quizId,
    contentId,
    courseId,
    attemptHistory?.attemptsUsed,
    attemptHistory?.attemptsRemaining,
    quizMeta.maxAttempts,
    bestAttemptId,
  ]);

  const displayResult = selectedAttemptId ? historicalResult : submitResult;

  const handleSubmit = async (autoFromTimer = false) => {
    if (!attemptData || submittingRef.current) return;

    const payload = {
      attemptId: attemptData.attemptId,
      answers: buildQuizSubmitAnswers(questions, answerState),
    };

    if (!autoFromTimer && !allAnswered) {
      return;
    }

    submittingRef.current = true;
    setIsFinalizing(true);
    setExpiredSubmitFailed(false);
    try {
      if (!autoFromTimer && !timeExpired) await flushNow();
      const response = await submitAttempt.mutateAsync(payload);
      await clearSnapshot();
      setSelectedAttemptId(null);
      setSubmitResult(response.data);
      setPhase('result');
      if (response.data.markedComplete && response.data.courseProgress !== undefined) {
        onProgressUpdated?.(response.data.courseProgress);
      }
    } catch {
      if (
        autoFromTimer || timeExpired ||
        (attemptData.timeLimitMinutes &&
          Date.now() >= new Date(attemptData.startedAt).getTime() + attemptData.timeLimitMinutes * 60_000)
      ) {
        setExpiredSubmitFailed(true);
      }
    } finally {
      submittingRef.current = false;
      setIsFinalizing(false);
    }
  };

  if (isHistoryPending && !attemptHistory) {
    return <LearnerContentSkeleton />;
  }

  if (phase === 'intro') {
    return (
      <div className="space-y-6">
        <div className="border-l-4 border-blue-500 bg-blue-50/60 px-5 py-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 text-blue-600" />
            <div>
              <h3 className="font-semibold text-foreground">Quiz</h3>
              {description ? (
                <p className="mt-1 text-sm text-muted-foreground">{description}</p>
              ) : null}
            </div>
          </div>
        </div>

        {quizOutcome ? (
          <LearnerAssessmentOutcomeBanner
            kind="quiz"
            outcome={quizOutcome}
            courseSlug={courseSlug}
            contentId={contentId}
            attemptsRemaining={attemptsRemaining}
            onRetry={
              quizOutcome === 'failed-retry'
                ? () => {
                    setSelectedAttemptId(null);
                    void handleStart();
                  }
                : undefined
            }
          />
        ) : null}

        <div className="grid gap-4 border-y border-slate-200 py-5 sm:grid-cols-2">
          <p className="text-sm">
            <span className="font-medium">Passing score:</span> {quizMeta.passingScore}%
          </p>
          <p className="text-sm">
            <span className="font-medium">Attempts remaining:</span>{' '}
            {unlimitedAttempts
              ? 'Unlimited'
              : `${attemptsRemaining} / ${formatQuizAttemptsCap(attemptsCap)}`}
          </p>
          <p className="text-sm">
            <span className="font-medium">Time limit:</span>{' '}
            {quizMeta.timeLimitMinutes ? `${quizMeta.timeLimitMinutes} minutes` : 'None'}
          </p>
          {attemptHistory?.bestPercentage != null ? (
            <p className="text-sm font-medium text-foreground">
              Best mark: {attemptHistory.bestScore ?? '—'} ({attemptHistory.bestPercentage}%)
              {hasPassed ? ' · Passed' : ''}
            </p>
          ) : hasPassed || isCompleted ? (
            <p className="text-sm font-medium text-emerald-600">You have passed this quiz.</p>
          ) : null}
        </div>

        {showAttemptHistory ? (
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Your marks</h3>
              {attemptHistory?.bestPercentage != null ? (
                <p className="text-xs text-muted-foreground">
                  Highest mark used for progress: {attemptHistory.bestPercentage}%
                </p>
              ) : null}
            </div>
            <div className="space-y-2">
              {submittedAttempts.map((attempt: QuizAttemptSummary, index: number) => {
                const isBest = attempt.id === bestAttemptId;
                return (
                  <button
                    key={attempt.id}
                    type="button"
                    onClick={() => {
                      setSelectedAttemptId(attempt.id);
                      setPhase('result');
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-left transition-colors hover:bg-muted/40',
                      isBest ? 'border-emerald-300 bg-emerald-50/60' : 'border-border',
                    )}
                  >
                    <div>
                      <p className="text-sm font-medium">
                        Attempt {submittedAttempts.length - index}
                        {isBest ? ' · Best' : ''}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {attempt.submittedAt
                          ? new Date(attempt.submittedAt).toLocaleString()
                          : 'Submitted'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={cn(
                          'text-sm font-semibold',
                          attempt.passed ? 'text-emerald-600' : 'text-destructive',
                        )}
                      >
                        {attempt.score} pts · {attempt.percentage}%
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {attempt.passed ? 'Passed' : 'Failed'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            {!canAttempt ? (
              <p className="text-xs text-muted-foreground">
                No attempts left. Tap an attempt above to review its marks in detail.
              </p>
            ) : null}
          </div>
        ) : null}

        {instructions || attemptData?.instructions ? (
          <AssessmentRichText value={instructions || attemptData?.instructions || ''} className="rounded-lg border px-4 py-3 text-muted-foreground" />
        ) : null}

        {inProgressAttempt && !hasPassed ? (
          <p className="text-sm text-muted-foreground">
            You have an attempt in progress. Starting again will resume it.
          </p>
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
              ) : inProgressAttempt ? (
                'Resume Quiz'
              ) : attemptHistory?.attemptsUsed ? (
                `Try Again (${attemptsRemaining} left)`
              ) : (
                'Start Quiz'
              )}
            </Button>
          ) : !hasPassed ? (
            <Button type="button" disabled className="min-w-[160px]">
              No Attempts Left
            </Button>
          ) : null}
        </div>
        {hasPassed || attemptHistory?.attemptsUsed ? (
          <AssessmentFooter target={footerTarget} onPrevious={onPrevious}>
            <Button type="button" variant={hasPassed ? 'default' : 'outline'} onClick={onContinue}>Continue Learning</Button>
          </AssessmentFooter>
        ) : null}
      </div>
    );
  }

  if (phase === 'result') {
    if (selectedAttemptId && isSelectedAttemptPending) {
      return <LearnerContentSkeleton />;
    }

    return (
      <div className="space-y-6">
        {quizOutcome ? (
          <LearnerAssessmentOutcomeBanner
            kind="quiz"
            outcome={quizOutcome}
            courseSlug={courseSlug}
            contentId={contentId}
            attemptsRemaining={attemptsRemaining}
            onRetry={
              quizOutcome === 'failed-retry'
                ? () => {
                    setSelectedAttemptId(null);
                    setPhase('intro');
                  }
                : undefined
            }
          />
        ) : null}
        {selectedAttemptId ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              Viewing attempt marks
              {displayResult?.usedBestScore ? ' · Best score' : ''}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedAttemptId(null);
                setPhase('intro');
              }}
            >
              Back to overview
            </Button>
          </div>
        ) : null}
        <QuizResultView
          result={displayResult}
          showCorrectAnswers={Boolean(displayResult?.showCorrectAnswers)}
          hiddenMessage={
            displayResult && !displayResult.showResults
              ? displayResult.message || 'Results are hidden by instructor.'
              : undefined
          }
        />
        <div className="flex flex-wrap gap-3">
          {canAttempt && !hasPassed ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSelectedAttemptId(null);
                setPhase('intro');
              }}
            >
              Try Again ({attemptsRemaining} left)
            </Button>
          ) : null}
        </div>
        <AssessmentFooter target={footerTarget} onPrevious={onPrevious}>
          <Button type="button" onClick={onContinue}>Continue Learning</Button>
        </AssessmentFooter>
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

      {timeExpired ? (
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {expiredSubmitFailed
            ? 'Time is up. Your quiz could not be submitted. Check your connection and try again.'
            : 'Time is up. Submitting your saved answers...'}
          {expiredSubmitFailed ? (
            <Button type="button" variant="outline" className="ml-3" onClick={() => void handleSubmit(true)} disabled={isFinalizing}>
              Retry submission
            </Button>
          ) : null}
        </div>
      ) : null}

      {currentQuestion ? (
        <motion.div key={currentQuestion.id} initial={reduceMotion ? false : { opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }} className="space-y-6 py-2">
          <div>
            <p className="inline-flex items-center rounded bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {currentQuestion.points} point{currentQuestion.points === 1 ? '' : 's'}
            </p>
            {currentQuestion.type === QuestionType.FILL_BLANKS ? (
              currentQuestion.instructions ? (
                <AssessmentRichText value={currentQuestion.instructions} className="mt-1 text-muted-foreground" />
              ) : null
            ) : (
              <><h3 className="mt-2 text-xl font-semibold leading-relaxed text-slate-900">{currentQuestion.title}</h3>{currentQuestion.instructions ? <AssessmentRichText value={currentQuestion.instructions} className="mt-2 text-muted-foreground" /> : null}</>
            )}
          </div>

          <LearnerQuestionInput
            question={currentQuestion}
            state={answerState}
            onStateChange={setAnswerState}
            disabled={timeExpired || isFinalizing || submitAttempt.isPending}
          />
        </motion.div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))}
          disabled={timeExpired || isFinalizing || currentIndex === 0 || submitAttempt.isPending}
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Previous
        </Button>

        {currentIndex < questions.length - 1 ? (
          <Button
            type="button"
            onClick={() => setCurrentIndex((index) => Math.min(questions.length - 1, index + 1))}
            disabled={timeExpired || isFinalizing || !currentQuestionAnswered || submitAttempt.isPending}
          >
            Next
            <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => handleSubmit(false)}
            disabled={timeExpired || isFinalizing || !allAnswered || submitAttempt.isPending}
          >
            {submitAttempt.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              'Submit Quiz'
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
