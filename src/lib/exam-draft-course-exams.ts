import type { QueryClient } from '@tanstack/react-query';
import { getCourseModules } from '@/api/module.api';
import { getModuleContents } from '@/api/content.api';
import { moduleQueryKeys } from '@/hooks/use-course-modules';
import { moduleContentQueryKeys } from '@/hooks/use-module-contents';
import { ContentType } from '@/types/content';
import { resolveLogicalExamId } from '@/lib/exam-draft-scope';
import { getCourseFinalExam } from '@/api/course-final-exam.api';

export type CourseExamDraftTarget = {
  logicalExamId: string;
  physicalExamId: string;
  title: string;
  moduleTitle?: string;
};

export async function fetchCourseExamDraftTargets(
  queryClient: QueryClient,
  courseId: string,
): Promise<CourseExamDraftTarget[]> {
  const targets = new Map<string, CourseExamDraftTarget>();

  const modules = await queryClient.fetchQuery({
    queryKey: moduleQueryKeys.list(courseId),
    queryFn: () => getCourseModules(courseId),
    staleTime: 0,
  });

  await Promise.all(
    modules.map(async (module) => {
      const contents = await queryClient.fetchQuery({
        queryKey: moduleContentQueryKeys.list(module.id),
        queryFn: () => getModuleContents(module.id),
        staleTime: 0,
      });
      for (const item of contents) {
        if (item.content.type !== ContentType.EXAM) continue;
        const exam = item.content.assessment?.exam;
        if (!exam?.id) continue;
        const logicalExamId = resolveLogicalExamId({ id: exam.id });
        targets.set(logicalExamId, {
          logicalExamId,
          physicalExamId: exam.id,
          title: item.content.title?.trim() || exam.id,
          moduleTitle: module.title,
        });
      }
    }),
  );

  const finalExamResponse = await getCourseFinalExam(courseId);
  const finalExam = finalExamResponse.data;
  const finalExamId = finalExam?.content?.examId;
  if (finalExamId) {
    const logicalExamId = resolveLogicalExamId({ id: finalExamId });
    targets.set(logicalExamId, {
      logicalExamId,
      physicalExamId: finalExamId,
      title: finalExam.content.title?.trim() || 'Final exam',
      moduleTitle: 'Final exam',
    });
  }

  return Array.from(targets.values());
}

export function formatCourseExamAttentionMessage(
  targets: CourseExamDraftTarget[],
  logicalExamId: string,
): string {
  const match = targets.find((target) => target.logicalExamId === logicalExamId);
  if (!match) {
    return `Exam draft (${logicalExamId}) needs attention — open that exam lesson and wait for saving to finish.`;
  }
  const where = match.moduleTitle ? `${match.title} (${match.moduleTitle})` : match.title;
  return `Exam "${where}" has unsaved or unsynced changes. Open that lesson and wait for saving to finish.`;
}