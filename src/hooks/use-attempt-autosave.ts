'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { autosaveExamAttempt } from '@/api/exam-attempt.api';
import { autosaveQuizAttempt } from '@/api/quiz-attempt.api';
import { getApiErrorResponseData } from '@/lib/api-error';
import {
  clearAttemptAutosaveSnapshot,
  writeAttemptAutosaveSnapshot,
} from '@/lib/attempt-autosave-storage';
import type { ExamAutosaveSnapshot } from '@/types/attempt-autosave';
import type { LearnerAnswerState } from '@/types/quiz-attempt';
import type { LearnerQuizQuestion } from '@/types/quiz-attempt';
import {
  buildAnswersRecord,
  buildQuestionLayoutFromLearnerQuestions,
  buildQuizSubmitAnswers,
} from '@/utils/question-utils';

export type AttemptSaveStatus = 'idle' | 'saving' | 'saved' | 'pending' | 'offline' | 'error';

type UseAttemptAutosaveConfig = {
  enabled: boolean;
  kind: 'quiz' | 'exam';
  assessmentId: string;
  courseId?: string;
  userId: string;
  attemptId: string | null;
  saveRevision: number;
  onSaveRevisionChange: (revision: number) => void;
  questions: LearnerQuizQuestion[];
  answerState: LearnerAnswerState;
  currentQuestionIndex: number;
  remainingSeconds?: number | null;
};

const DEBOUNCE_MS = 800;
const RETRY_MS = 4000;

export function useAttemptAutosave(config: UseAttemptAutosaveConfig) {
  const {
    enabled,
    kind,
    assessmentId,
    courseId,
    userId,
    attemptId,
    saveRevision,
    onSaveRevisionChange,
    questions,
    answerState,
    currentQuestionIndex,
    remainingSeconds,
  } = config;

  const [status, setStatus] = useState<AttemptSaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const clientRevisionRef = useRef(0);
  const saveRevisionRef = useRef(saveRevision);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef(false);
  const queuedRef = useRef(false);
  const unmountedRef = useRef(false);

  const latestRef = useRef({
    answerState,
    currentQuestionIndex,
    questions,
    remainingSeconds,
  });

  latestRef.current = { answerState, currentQuestionIndex, questions, remainingSeconds };
  saveRevisionRef.current = saveRevision;

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);

  const buildSnapshot = useCallback(
    (pendingServerSync: boolean): ExamAutosaveSnapshot | null => {
      if (!attemptId) return null;
      clientRevisionRef.current += 1;
      const { questionOrder, shuffledOptionsOrder } = buildQuestionLayoutFromLearnerQuestions(
        latestRef.current.questions,
      );
      return {
        attemptId,
        quizId: assessmentId,
        userId,
        updatedAt: new Date().toISOString(),
        clientRevision: clientRevisionRef.current,
        remainingSeconds: latestRef.current.remainingSeconds ?? undefined,
        currentQuestionIndex: latestRef.current.currentQuestionIndex,
        answers: buildAnswersRecord(
          latestRef.current.questions,
          latestRef.current.answerState,
        ),
        questionOrder,
        shuffledOptionsOrder,
        submitState: 'NOT_SUBMITTED',
        pendingServerSync,
      };
    },
    [assessmentId, attemptId, userId],
  );

  const persistLocal = useCallback(
    async (pendingServerSync: boolean) => {
      const snapshot = buildSnapshot(pendingServerSync);
      if (snapshot) {
        await writeAttemptAutosaveSnapshot(snapshot);
      }
    },
    [buildSnapshot],
  );

  const performServerSave = useCallback(async () => {
    if (!enabled || !attemptId || inFlightRef.current) {
      if (enabled && attemptId) queuedRef.current = true;
      return;
    }

    inFlightRef.current = true;
    setStatus((current) => (current === 'offline' ? current : 'saving'));

    const { questions: latestQuestions, answerState: latestAnswers, currentQuestionIndex: index } =
      latestRef.current;
    const { questionOrder, shuffledOptionsOrder } =
      buildQuestionLayoutFromLearnerQuestions(latestQuestions);

    const payload = {
      attemptId,
      expectedSaveRevision: saveRevisionRef.current,
      currentQuestionIndex: index,
      questionOrder,
      shuffledOptionsOrder,
      answers: buildQuizSubmitAnswers(latestQuestions, latestAnswers),
    };

    try {
      const response =
        kind === 'quiz'
          ? await autosaveQuizAttempt(assessmentId, payload, courseId)
          : await autosaveExamAttempt(assessmentId, payload, courseId);

      if (unmountedRef.current) return;

      onSaveRevisionChange(response.data.saveRevision);
      saveRevisionRef.current = response.data.saveRevision;
      setLastSavedAt(new Date().toISOString());
      setStatus('saved');
      await persistLocal(false);
    } catch (error) {
      if (unmountedRef.current) return;

      const offline = typeof window !== 'undefined' && !window.navigator.onLine;
      const conflict =
        isAxiosError(error) && error.response?.status === 409
          ? getApiErrorResponseData(error)
          : null;

      if (conflict?.code === 'AUTOSAVE_REVISION_CONFLICT') {
        const nextRevision =
          typeof conflict.saveRevision === 'number' ? conflict.saveRevision : saveRevisionRef.current;
        onSaveRevisionChange(nextRevision);
        saveRevisionRef.current = nextRevision;
        setStatus('pending');
        await persistLocal(true);
        if (!retryTimerRef.current) {
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            void performServerSave();
          }, RETRY_MS);
        }
        return;
      }

      setStatus(offline ? 'offline' : 'pending');
      await persistLocal(true);

      if (!retryTimerRef.current) {
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null;
          void performServerSave();
        }, RETRY_MS);
      }
    } finally {
      inFlightRef.current = false;
      if (!unmountedRef.current && queuedRef.current) {
        queuedRef.current = false;
        void performServerSave();
      }
    }
  }, [assessmentId, attemptId, courseId, enabled, kind, onSaveRevisionChange, persistLocal]);

  const scheduleServerSave = useCallback(() => {
    if (!enabled || !attemptId) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void performServerSave();
    }, DEBOUNCE_MS);
  }, [attemptId, enabled, performServerSave]);

  useEffect(() => {
    if (!enabled || !attemptId) return;
    void persistLocal(true);
    scheduleServerSave();
  }, [
    enabled,
    attemptId,
    answerState,
    currentQuestionIndex,
    questions,
    persistLocal,
    scheduleServerSave,
  ]);

  useEffect(() => {
    if (!enabled) return;
    const handleOnline = () => {
      setStatus((current) => (current === 'offline' ? 'pending' : current));
      void performServerSave();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [enabled, performServerSave]);

  const flushNow = useCallback(async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    await performServerSave();
  }, [performServerSave]);

  const clearSnapshot = useCallback(async () => {
    if (attemptId) {
      await clearAttemptAutosaveSnapshot(attemptId);
    }
  }, [attemptId]);

  return {
    status,
    lastSavedAt,
    flushNow,
    clearSnapshot,
  };
}
