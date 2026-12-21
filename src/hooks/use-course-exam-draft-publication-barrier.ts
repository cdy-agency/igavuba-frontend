'use client';

import { useCallback, useMemo, useState } from 'react';
import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { useDashboard } from '@/contexts/dashboard-context';
import type { Course } from '@/types/course';
import type { ExamDraftPublicationCheckpoint } from '@/lib/exam-draft-publication';
import type { ExamDraftPublicationIntent } from '@/lib/exam-draft-publication';
import {
  assertCourseCheckpointBeforeServerMutation,
  prepareCourseExamDraftsForAction,
  resolveExamDraftRevisionIdForCourse,
} from '@/lib/exam-draft-course-publication';
import { ExamDraftStorage } from '@/lib/exam-draft-storage';

export function useCourseExamDraftPublicationBarrier(input: {
  course: Course | null | undefined;
  refetchCourse: () => Promise<Course | undefined>;
  blockWhenBuilderSaving?: boolean;
  builderSavePending?: boolean;
}) {
  const { course, refetchCourse, blockWhenBuilderSaving, builderSavePending } = input;
  const queryClient = useQueryClient();
  const mutationCount = useIsMutating();
  const { user } = useDashboard();
  const storage = useMemo(() => new ExamDraftStorage(), []);
  const [examPublicationPrep, setExamPublicationPrep] = useState(false);

  const runWithBarrier = useCallback(
    async (
      intent: ExamDraftPublicationIntent,
      verifyCheckpoint: (next: Course) => ExamDraftPublicationCheckpoint,
      runServerAction: () => void,
    ): Promise<void> => {
      if (
        (blockWhenBuilderSaving && builderSavePending) ||
        queryClient.isMutating() > 0
      ) {
        toast.error(
          intent === 'discard'
            ? 'Wait for your changes to finish saving before discarding.'
            : 'Wait for your changes to finish saving before publishing.',
        );
        return;
      }
      if (!course?.id || !user?.id) {
        toast.error('Sign in again before continuing.');
        return;
      }

      const checkpointRevisionId = resolveExamDraftRevisionIdForCourse(course);
      setExamPublicationPrep(true);
      try {
        const preparation = await prepareCourseExamDraftsForAction({
          course,
          userId: user.id,
          queryClient,
          storage,
          intent,
          verifyCheckpoint,
          refetchCourse,
        });
        if (!preparation.ok) {
          toast.error(preparation.message);
          return;
        }
        const refreshed = await refetchCourse();
        const assertion = assertCourseCheckpointBeforeServerMutation(
          refreshed ?? course,
          checkpointRevisionId,
          verifyCheckpoint,
        );
        if (!assertion.ok) {
          toast.error(assertion.message);
          return;
        }
        runServerAction();
      } finally {
        setExamPublicationPrep(false);
      }
    },
    [
      blockWhenBuilderSaving,
      builderSavePending,
      course,
      queryClient,
      refetchCourse,
      storage,
      user?.id,
    ],
  );

  return { runWithBarrier, examPublicationPrep };
}