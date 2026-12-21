'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DashboardSortHeader, DashboardTableSkeleton, DashboardTableSurface } from '@/components/dashboard/shared/modern-table';
import { useDashboardTableSort } from '@/hooks/use-dashboard-table-sort';
import { Input } from '@/components/ui/input';
import { DeleteDialog } from '@/components/dialog/delete-dialog';
import { useDeleteExam } from '@/hooks/use-exam';
import { useExamList } from '@/hooks/use-exam-list';
import { useAuthReady } from '@/hooks/use-auth-ready';
import type { ExamListItem } from '@/types/exam.types';
import { getApiErrorMessage } from '@/lib/auth';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  buildAssessmentsPath,
  buildCourseBuilderContentPath,
  buildExamBuilderPath,
} from '@/lib/course-builder-navigation';
import { TableRowActions } from '@/components/dashboard/shared/table-row-actions';

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));
}

const EXAM_SORT = {
  title: (exam: ExamListItem) => exam.title,
  course: (exam: ExamListItem) => exam.courseTitle,
  questions: (exam: ExamListItem) => exam.questionsCount,
  passing: (exam: ExamListItem) => exam.passingScore,
  attempts: (exam: ExamListItem) => exam.maxAttempts,
  submissions: (exam: ExamListItem) => exam.submissionsCount ?? 0,
  created: (exam: ExamListItem) => Date.parse(exam.createdAt),
};

function getExamBuilderHref(exam: ExamListItem) {
  if (exam.courseSlug) {
    return buildCourseBuilderContentPath({
      courseSlug: exam.courseSlug,
      contentId: exam.contentId,
      moduleId: exam.isFinalExam ? undefined : exam.moduleId,
    });
  }
  return buildExamBuilderPath({
    examId: exam.examId,
    courseSlug: exam.courseSlug || undefined,
    contentId: exam.contentId,
    returnTo: exam.courseSlug ? 'builder' : 'assessments',
  });
}

export function ExamManagementPage({ embedded = false }: { embedded?: boolean }) {
  const authReady = useAuthReady();
  const { data: exams = [], isPending, isError, error, refetch } = useExamList(authReady);
  const deleteExamMutation = useDeleteExam();

  const [search, setSearch] = useState('');
  const [examToDelete, setExamToDelete] = useState<ExamListItem | null>(null);

  const filteredExams = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return exams;
    return exams.filter(
      (exam: ExamListItem) =>
        exam.title.toLowerCase().includes(query) ||
        exam.courseTitle?.toLowerCase().includes(query),
    );
  }, [exams, search]);
  const { sortedRows, sort, toggleSort } = useDashboardTableSort(filteredExams, EXAM_SORT);

  return (
    <div className="space-y-4">
      {!embedded ? (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href={buildAssessmentsPath('exams')} className="hover:text-foreground">
              Assessments
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="font-medium text-foreground">Exams</span>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Exam Management</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Build exams, attach them to courses, and review submissions here.
              </p>
            </div>
            <Button asChild size="sm" className="h-8 shrink-0 px-3 text-xs">
              <Link href={buildExamBuilderPath()}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Add Exam
              </Link>
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="relative w-full sm:w-72">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search exams..."
          className="h-9 bg-background pl-9 text-sm shadow-none"
        />
      </div>
      {embedded ? <Button asChild size="sm" className="h-9"><Link href={buildExamBuilderPath()}><Plus className="mr-1.5 h-4 w-4" />Add Exam</Link></Button> : null}
      </div>

      <DashboardTableSurface>
        {isPending ? (
          <DashboardTableSkeleton headers={['Title', 'Course', 'Questions', 'Passing Score', 'Max Attempts', 'Submissions', 'Created', 'Actions']} />
        ) : isError ? (
          <div className="space-y-3 px-6 py-12 text-center text-sm">
            <p className="text-destructive">
              {getApiErrorMessage(error, 'Unable to load exams. Restart the backend after pulling the latest code.')}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : filteredExams.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">
            No exams found. Create an exam from here or from a course builder.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b bg-muted/30 text-left">
                <tr>
                  <DashboardSortHeader label="Title" columnKey="title" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Course" columnKey="course" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Questions" columnKey="questions" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Passing Score" columnKey="passing" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Max Attempts" columnKey="attempts" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Submissions" columnKey="submissions" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Created" columnKey="created" sort={sort} onSort={toggleSort} />
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((exam: ExamListItem) => (
                  <tr key={exam.examId} className="border-b last:border-b-0">
                    <td className="px-4 py-3 font-medium">
                      <Link
                        href={getExamBuilderHref(exam)}
                        className="hover:text-primary hover:underline"
                      >
                        {exam.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {exam.courseTitle ?? 'Not linked to a course'}
                      {exam.isFinalExam ? (
                        <span className="block text-xs">Final exam</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">{exam.questionsCount}</td>
                    <td className="px-4 py-3">{exam.passingScore}%</td>
                    <td className="px-4 py-3">{exam.maxAttempts}</td>
                    <td className="px-4 py-3 tabular-nums">
                      <Link
                        href={`/dashboard/exams/${exam.examId}/submissions`}
                        className="font-medium hover:text-primary hover:underline"
                      >
                        {exam.submissionsCount ?? 0}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(exam.createdAt)}</td>
                    <td className="px-4 py-3">
                      <TableRowActions
                        editHref={getExamBuilderHref(exam)}
                        submissionsHref={`/dashboard/exams/${exam.examId}/submissions`}
                        onDelete={() => setExamToDelete(exam)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DashboardTableSurface>

      <DeleteDialog
        isOpen={Boolean(examToDelete)}
        onOpenChange={(open) => {
          if (!open) setExamToDelete(null);
        }}
        title="Delete exam"
        description={
          examToDelete
            ? `Delete "${examToDelete.title}"? Detach it from the course builder first if deletion fails.`
            : undefined
        }
        confirmText="Delete exam"
        onConfirm={async () => {
          if (!examToDelete) return;
          try {
            await deleteExamMutation.mutateAsync(examToDelete.examId);
            setExamToDelete(null);
            void refetch();
          } catch (error) {
            toast.error(getApiErrorMessage(error, 'Unable to delete exam.'));
          }
        }}
      />
    </div>
  );
}
