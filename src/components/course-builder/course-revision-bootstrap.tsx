'use client';

import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { moduleQueryKeys } from '@/hooks/use-course-modules';
import { CourseLifecycleStatus } from '@/types/course-status';

/** Prevents duplicate start-revision calls across remounts / Strict Mode. */
const revisionBootstrapStarted = new Set<string>();

export function clearRevisionBootstrapLock(courseId: string) {
  revisionBootstrapStarted.delete(courseId);
}

interface CourseRevisionBootstrapProps {
  courseId: string;
  courseStatus: string;
  hasUnpublishedChanges: boolean;
  activeRevisionWorkspaceId: string | null | undefined;
  isOwner: boolean;
  readOnly: boolean;
  onReady?: () => void;
}

/**
 * Resumes loading when an in-progress draft revision already exists.
 * Does not create a new draft on page load (that would undo a successful publish in the UI).
 */
export function CourseRevisionBootstrap({
  courseId,
  courseStatus,
  hasUnpublishedChanges,
  activeRevisionWorkspaceId,
  isOwner,
  readOnly,
  onReady,
}: CourseRevisionBootstrapProps) {
  const queryClient = useQueryClient();
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    if (
      !courseId ||
      readOnly ||
      !isOwner ||
      courseStatus !== CourseLifecycleStatus.PUBLISHED
    ) {
      onReadyRef.current?.();
      return;
    }

    const hasActiveDraft =
      hasUnpublishedChanges && Boolean(activeRevisionWorkspaceId);

    if (!hasActiveDraft) {
      onReadyRef.current?.();
      return;
    }

    if (revisionBootstrapStarted.has(courseId)) {
      onReadyRef.current?.();
      return;
    }

    revisionBootstrapStarted.add(courseId);

    // Draft already exists — only refresh module lists (do not call start-revision again).
    void queryClient.invalidateQueries({ queryKey: moduleQueryKeys.list(courseId) });
    void queryClient.invalidateQueries({ queryKey: ['module-contents'] });
    onReadyRef.current?.();
  }, [
    courseId,
    courseStatus,
    hasUnpublishedChanges,
    activeRevisionWorkspaceId,
    isOwner,
    readOnly,
    queryClient,
  ]);

  return null;
}
