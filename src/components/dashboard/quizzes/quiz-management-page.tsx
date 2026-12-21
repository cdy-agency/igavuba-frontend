'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, ChevronRight, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DeleteDialog } from '@/components/dialog/delete-dialog';
import { useDeleteQuiz } from '@/hooks/use-quiz';
import { useQuizList } from '@/hooks/use-quiz-list';
import { useAuthReady } from '@/hooks/use-auth-ready';
import type { QuizListItem } from '@/types/quiz';
import { getApiErrorMessage } from '@/lib/auth';
import { toast } from '@/lib/toast';
import { DashboardSortHeader, DashboardTableSkeleton, DashboardTableSurface } from '@/components/dashboard/shared/modern-table';
import { useDashboardTableSort } from '@/hooks/use-dashboard-table-sort';
import { TableRowActions } from '@/components/dashboard/shared/table-row-actions';
import { buildCourseBuilderContentPath } from '@/lib/course-builder-navigation';

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));
}

const QUIZ_SORT = {
  title: (quiz: QuizListItem) => quiz.title,
  module: (quiz: QuizListItem) => quiz.moduleTitle,
  questions: (quiz: QuizListItem) => quiz.questionsCount,
  passing: (quiz: QuizListItem) => quiz.passingScore,
  attempts: (quiz: QuizListItem) => quiz.maxAttempts,
  submissions: (quiz: QuizListItem) => quiz.submissionsCount,
  created: (quiz: QuizListItem) => Date.parse(quiz.createdAt),
};

export function QuizManagementPage({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const authReady = useAuthReady();
  const { data: quizzes = [], isPending, refetch } = useQuizList(authReady);
  const deleteQuizMutation = useDeleteQuiz();

  const [search, setSearch] = useState('');
  const [quizToDelete, setQuizToDelete] = useState<QuizListItem | null>(null);

  const filteredQuizzes = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return quizzes;
    return quizzes.filter(
      (quiz: QuizListItem) =>
        quiz.title.toLowerCase().includes(query) ||
        quiz.moduleTitle?.toLowerCase().includes(query) ||
        quiz.courseTitle?.toLowerCase().includes(query),
    );
  }, [quizzes, search]);
  const { sortedRows, sort, toggleSort } = useDashboardTableSort(filteredQuizzes, QUIZ_SORT);

  return (
    <div className="space-y-4">
      {!embedded ? (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href="/dashboard/courses" className="hover:text-foreground">
              Courses
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="font-medium text-foreground">Quizzes</span>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Quiz Management</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Create, edit, preview, and delete quizzes across your courses.
              </p>
            </div>
            <Button asChild size="sm" className="h-8 shrink-0 px-3 text-xs"><Link href="/dashboard/courses">
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add Quiz
            </Link></Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="relative w-full sm:w-72">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search quizzes..."
          className="h-9 bg-background pl-9 text-sm shadow-none"
        />
      </div>
      {embedded ? <Button asChild size="sm" className="h-9"><Link href="/dashboard/courses"><Plus className="mr-1.5 h-4 w-4" />Add Quiz</Link></Button> : null}
      </div>

      <DashboardTableSurface>
        {isPending ? (
          <DashboardTableSkeleton headers={['Title', 'Module', 'Questions', 'Passing Score', 'Max Attempts', 'Submissions', 'Created', 'Actions']} />
        ) : filteredQuizzes.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">
            No quizzes found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b bg-muted/30 text-left">
                <tr>
                  <DashboardSortHeader label="Title" columnKey="title" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Module" columnKey="module" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Questions" columnKey="questions" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Passing Score" columnKey="passing" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Max Attempts" columnKey="attempts" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Submissions" columnKey="submissions" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Created" columnKey="created" sort={sort} onSort={toggleSort} />
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((quiz: QuizListItem) => (
                  <tr
                    key={quiz.quizId}
                    className={quiz.courseSlug ? 'cursor-pointer border-b last:border-b-0' : 'border-b last:border-b-0'}
                    onClick={(event) => {
                      if (!quiz.courseSlug || event.defaultPrevented || window.getSelection()?.toString()) return;
                      if ((event.target as HTMLElement).closest('a, button, [data-row-actions]')) return;
                      router.push(buildCourseBuilderContentPath({ courseSlug: quiz.courseSlug, contentId: quiz.contentId, moduleId: quiz.moduleId ?? undefined }));
                    }}
                  >
                    <td className="px-4 py-3 font-medium">
                      {quiz.courseSlug ? <Link className="hover:text-primary hover:underline" href={buildCourseBuilderContentPath({ courseSlug: quiz.courseSlug, contentId: quiz.contentId, moduleId: quiz.moduleId ?? undefined })}>{quiz.title}</Link> : <>{quiz.title}<span className="block text-xs font-normal text-muted-foreground">Not attached to a course</span></>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {quiz.moduleTitle ?? '—'}
                      {quiz.courseTitle ? (
                        <span className="block text-xs">{quiz.courseTitle}</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">{quiz.questionsCount}</td>
                    <td className="px-4 py-3">{quiz.passingScore}%</td>
                    <td className="px-4 py-3">{quiz.maxAttempts}</td>
                    <td className="px-4 py-3 tabular-nums">
                      <Link
                        href={`/dashboard/quizzes/${quiz.quizId}/attempts`}
                        className="font-medium hover:text-primary hover:underline"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {quiz.submissionsCount}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(quiz.createdAt)}</td>
                    <td className="px-4 py-3" data-row-actions>
                      <TableRowActions
                        editHref={quiz.courseSlug ? buildCourseBuilderContentPath({ courseSlug: quiz.courseSlug, contentId: quiz.contentId, moduleId: quiz.moduleId ?? undefined }) : null}
                        submissionsHref={`/dashboard/quizzes/${quiz.quizId}/attempts`}
                        onDelete={() => setQuizToDelete(quiz)}
                        secondary={quiz.courseSlug ? [{ label: 'View course', href: `/dashboard/courses/${quiz.courseSlug}`, icon: BookOpen }] : []}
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
        isOpen={Boolean(quizToDelete)}
        onOpenChange={(open) => {
          if (!open) setQuizToDelete(null);
        }}
        title="Delete quiz"
        description={
          quizToDelete
            ? `Delete "${quizToDelete.title}"? The quiz must not be attached to any module. Detach it from the course builder first if deletion fails.`
            : undefined
        }
        confirmText="Delete quiz"
        onConfirm={async () => {
          if (!quizToDelete) return;
          try {
            await deleteQuizMutation.mutateAsync(quizToDelete.quizId);
            setQuizToDelete(null);
            void refetch();
          } catch (error) {
            toast.error(getApiErrorMessage(error, 'Unable to delete quiz.'));
          }
        }}
      />
    </div>
  );
}
