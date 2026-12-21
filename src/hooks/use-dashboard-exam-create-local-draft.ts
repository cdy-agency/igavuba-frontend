'use client';

import { useEffect } from 'react';
import { useLocalDraft } from '@/hooks/use-autosave';
import type { DraftQuestionValues } from '@/schema/question.schema';

export interface DashboardExamCreateLocalDraft {
  title: string;
  description: string;
  instructions: string;
  courseId: string;
  passingScore: number;
  maxAttempts: number;
  timeLimitMinutes: string;
  availableFrom: string;
  availableTo: string;
  isPublished: boolean;
  questions: DraftQuestionValues[];
}

const STORAGE_PREFIX = 'dashboard-exam-create-draft';

/**
 * Create-flow recovery only (no server exam id yet).
 * IndexedDB instructor draft is enabled after the exam exists — avoids orphan API rows mid-create.
 */
export function useDashboardExamCreateLocalDraft(
  userId: string | undefined,
  enabled: boolean,
  snapshot: DashboardExamCreateLocalDraft,
) {
  const storageKey = `${STORAGE_PREFIX}:${userId ?? 'guest'}`;
  const { draft, setDraft, clearDraft, hydrated } = useLocalDraft<DashboardExamCreateLocalDraft>(
    storageKey,
    snapshot,
  );
  useEffect(() => {
    if (!enabled || !hydrated) return;
    const timer = setTimeout(() => setDraft(snapshot), 400);
    return () => clearTimeout(timer);
  }, [enabled, hydrated, setDraft, snapshot]);

  const hasRecoverableDraft =
    enabled &&
    hydrated &&
    Boolean(draft.title.trim() || draft.description.trim() || draft.questions.length > 1);

  return {
    hydrated,
    recoverableDraft: draft,
    hasRecoverableDraft,
    applyRecoverableDraft: (apply: (value: DashboardExamCreateLocalDraft) => void) => {
      apply(draft);
    },
    dismissRecoverableDraft: () => clearDraft(),
    clearAfterSuccessfulCreate: () => clearDraft(),
  };
}