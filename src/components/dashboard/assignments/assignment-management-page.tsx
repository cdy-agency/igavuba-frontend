'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DashboardSortHeader, DashboardTableSkeleton, DashboardTableSurface } from '@/components/dashboard/shared/modern-table';
import { useDashboardTableSort } from '@/hooks/use-dashboard-table-sort';
import { Input } from '@/components/ui/input';
import { DeleteDialog } from '@/components/dialog/delete-dialog';
import { useDeleteAssignment } from '@/hooks/use-assignment';
import { useAssignmentList } from '@/hooks/use-assignment-list';
import { useAuthReady } from '@/hooks/use-auth-ready';
import type { AssignmentListItem } from '@/types/assignment.types';
import { getApiErrorMessage } from '@/lib/auth';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  buildAssessmentsPath,
  buildCourseBuilderContentPath,
} from '@/lib/course-builder-navigation';
import { TableRowActions } from '@/components/dashboard/shared/table-row-actions';

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));
}

const ASSIGNMENT_SORT = {
  title: (assignment: AssignmentListItem) => assignment.title,
  module: (assignment: AssignmentListItem) => assignment.moduleTitle,
  due: (assignment: AssignmentListItem) => assignment.dueDate ? Date.parse(assignment.dueDate) : null,
  status: (assignment: AssignmentListItem) => assignment.status,
  submissions: (assignment: AssignmentListItem) => assignment.submissionsCount,
  created: (assignment: AssignmentListItem) => Date.parse(assignment.createdAt),
};

function getAssignmentBuilderHref(assignment: AssignmentListItem) {
  if (!assignment.courseSlug) {
    return '/dashboard/courses';
  }

  return buildCourseBuilderContentPath({
    courseSlug: assignment.courseSlug,
    contentId: assignment.contentId,
    moduleId: assignment.moduleId,
  });
}

export function AssignmentManagementPage({ embedded = false }: { embedded?: boolean }) {
  const authReady = useAuthReady();
  const { data: assignments = [], isPending } = useAssignmentList(authReady);
  const deleteAssignmentMutation = useDeleteAssignment();

  const [search, setSearch] = useState('');
  const [assignmentToDelete, setAssignmentToDelete] = useState<AssignmentListItem | null>(null);

  const filteredAssignments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return assignments;
    return assignments.filter(
      (assignment: AssignmentListItem) =>
        assignment.title.toLowerCase().includes(query) ||
        assignment.moduleTitle?.toLowerCase().includes(query) ||
        assignment.courseTitle?.toLowerCase().includes(query),
    );
  }, [assignments, search]);
  const { sortedRows, sort, toggleSort } = useDashboardTableSort(filteredAssignments, ASSIGNMENT_SORT);

  return (
    <div className="space-y-4">
      {!embedded ? (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href={buildAssessmentsPath('assignments')} className="hover:text-foreground">
              Assessments
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="font-medium text-foreground">Assignments</span>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Assignment Management</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Create assignments in the course builder, then review and grade submissions here.
              </p>
            </div>
            <Button asChild size="sm" className="h-8 shrink-0 px-3 text-xs">
              <Link href="/dashboard/courses">
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Add Assignment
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
          placeholder="Search assignments..."
          className="h-9 bg-background pl-9 text-sm shadow-none"
        />
      </div>
      {embedded ? <Button asChild size="sm" className="h-9"><Link href="/dashboard/courses"><Plus className="mr-1.5 h-4 w-4" />Add Assignment</Link></Button> : null}
      </div>

      <DashboardTableSurface>
        {isPending ? (
          <DashboardTableSkeleton headers={['Title', 'Module', 'Due Date', 'Status', 'Submissions', 'Created', 'Actions']} />
        ) : filteredAssignments.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">
            No assignments found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b bg-muted/30 text-left">
                <tr>
                  <DashboardSortHeader label="Title" columnKey="title" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Module" columnKey="module" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Due Date" columnKey="due" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Status" columnKey="status" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Submissions" columnKey="submissions" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Created" columnKey="created" sort={sort} onSort={toggleSort} />
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((assignment: AssignmentListItem) => (
                  <tr key={assignment.id} className="border-b last:border-b-0">
                    <td className="px-4 py-3 font-medium">
                      <Link
                        href={getAssignmentBuilderHref(assignment)}
                        className="hover:text-primary hover:underline"
                      >
                        {assignment.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {assignment.moduleTitle}
                      <span className="block text-xs">{assignment.courseTitle}</span>
                    </td>
                    <td className="px-4 py-3">
                      {assignment.dueDate ? formatDate(assignment.dueDate) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={assignment.status === 'Published' ? 'rounded bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-700' : assignment.status === 'Closed' ? 'rounded bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800' : 'rounded bg-muted px-2 py-1 text-xs font-medium text-muted-foreground'}>
                        {assignment.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <Link
                        href={`/dashboard/assignments/${assignment.id}/submissions`}
                        className="font-medium hover:text-primary hover:underline"
                      >
                        {assignment.submissionsCount}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{formatDate(assignment.createdAt)}</td>
                    <td className="px-4 py-3">
                      <TableRowActions
                        editHref={assignment.courseSlug ? getAssignmentBuilderHref(assignment) : null}
                        submissionsHref={`/dashboard/assignments/${assignment.id}/submissions`}
                        onDelete={() => setAssignmentToDelete(assignment)}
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
        isOpen={Boolean(assignmentToDelete)}
        onOpenChange={(open) => {
          if (!open) setAssignmentToDelete(null);
        }}
        title="Delete assignment"
        description={
          assignmentToDelete
            ? `Delete "${assignmentToDelete.title}"? This removes the assignment content permanently.`
            : undefined
        }
        confirmText="Delete assignment"
        onConfirm={async () => {
          if (!assignmentToDelete) return;
          try {
            await deleteAssignmentMutation.mutateAsync(assignmentToDelete.id);
            setAssignmentToDelete(null);
          } catch (error) {
            toast.error(getApiErrorMessage(error, 'Unable to delete assignment.'));
          }
        }}
      />
    </div>
  );
}
