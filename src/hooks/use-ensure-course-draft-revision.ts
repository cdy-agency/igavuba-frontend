'use client';

import { useQueryClient } from '@tanstack/react-query';
import { startCourseRevision } from '@/api/course-revision.api';
import { getCourseModules } from '@/api/module.api';
import { moduleQueryKeys } from '@/hooks/use-course-modules';
import { moduleContentQueryKeys } from '@/hooks/use-module-contents';
import { courseQueryKeys } from '@/hooks/use-courses';
import { CourseLifecycleStatus } from '@/types/course-status';
import { shouldBlockAutoStartDraft } from '@/lib/course-revision-publish-guard';

type CourseDraftRevisionContext = {
  id: string;
  status: string;
  hasUnpublishedChanges?: boolean;
};

/**
 * Starts a draft revision for a published course when the owner begins editing.
 * Returns true when a new draft workspace was created (caller should refetch modules/course).
 */
export async function ensureCourseDraftRevision(
  queryClient: ReturnType<typeof useQueryClient>,
  course: CourseDraftRevisionContext | null | undefined,
  options?: { moduleId?: string },
): Promise<boolean> {
  if (!course?.id || course.status !== CourseLifecycleStatus.PUBLISHED) {
    return false;
  }

  if (course.hasUnpublishedChanges) {
    return false;
  }

  if (shouldBlockAutoStartDraft(course.id)) {
    return false;
  }

  const response = await startCourseRevision(course.id);
  if (response.data?.examCloneMappings?.length) {
    const { stashExamCloneMappings } = await import('@/lib/exam-clone-mapping-session');
    stashExamCloneMappings(course.id, response.data.examCloneMappings);
  }
  if (response.data?.alreadyExists) {
    return false;
  }

  await queryClient.invalidateQueries({ queryKey: courseQueryKeys.all });
  const modules = await queryClient.fetchQuery({
    queryKey: moduleQueryKeys.list(course.id),
    queryFn: () => getCourseModules(course.id),
    staleTime: 0,
  });
  await Promise.all(
    modules.map((module) =>
      queryClient.invalidateQueries({
        queryKey: moduleContentQueryKeys.list(module.id),
      }),
    ),
  );
  if (options?.moduleId) {
    await queryClient.invalidateQueries({
      queryKey: moduleContentQueryKeys.list(options.moduleId),
    });
  }
  return true;
}