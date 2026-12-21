'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Eye, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCourseResults } from '@/hooks/use-course-results';
import type {
  CourseLearnerResultRow,
  CourseResultsEnrollmentFilter,
  CourseResultsStatusFilter,
} from '@/types/course-results.types';
import { cn } from '@/lib/utils';
import { DashboardLearnerType, DashboardSortHeader, DashboardStatus, DashboardTableSkeleton, DashboardTableSurface, ModernPersonCell } from '@/components/dashboard/shared/modern-table';
import { useDashboardTableSort } from '@/hooks/use-dashboard-table-sort';
import { TableRowActions } from '@/components/dashboard/shared/table-row-actions';

function formatPercent(value: number | null) {
  if (value === null || value === undefined) return '—';
  return `${value}%`;
}

const RESULT_HEADERS = ['Student', 'Type', 'Progress', 'Quiz Avg', 'Assignment Avg', 'Overall', 'Completed', 'Status', 'Actions'];
const STATUS_FILTERS: { value: CourseResultsStatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'passed', label: 'Passed' },
  { value: 'failed', label: 'Failed' },
  { value: 'completed', label: 'Completed' },
  { value: 'in_progress', label: 'In progress' },
];
const RESULT_SORT = {
  student: (row: CourseLearnerResultRow) => row.name || row.email,
  type: (row: CourseLearnerResultRow) => row.enrollmentType,
  progress: (row: CourseLearnerResultRow) => row.progress,
  quiz: (row: CourseLearnerResultRow) => row.quizAverage,
  assignment: (row: CourseLearnerResultRow) => row.assignmentAverage,
  overall: (row: CourseLearnerResultRow) => row.overallAverage,
  completed: (row: CourseLearnerResultRow) => row.completed,
  status: (row: CourseLearnerResultRow) => row.completed ? 'Completed' : row.passed === true ? 'Passed' : row.passed === false ? 'Failed' : 'In Progress',
};
const EMPTY_LEARNERS: CourseLearnerResultRow[] = [];

function StatusBadge({
  completed,
  passed,
}: {
  completed: boolean;
  passed: boolean | null;
}) {
  const label = completed ? 'Completed' : passed === true ? 'Passed' : passed === false ? 'Failed' : 'In progress';
  return <DashboardStatus label={label} tone={completed ? 'success' : passed === true ? 'info' : passed === false ? 'danger' : 'warning'} />;
}

export function CourseResultsPage({ courseSlug }: { courseSlug: string }) {
  const [enrollmentType, setEnrollmentType] =
    useState<CourseResultsEnrollmentFilter>('all');
  const [status, setStatus] = useState<CourseResultsStatusFilter>('all');

  const queryParams = useMemo(
    () => ({ enrollmentType, status }),
    [enrollmentType, status],
  );

  const { data, isPending, isError, refetch } = useCourseResults(courseSlug, queryParams, Boolean(courseSlug));
  const { sortedRows, sort, toggleSort } = useDashboardTableSort(data?.learners ?? EMPTY_LEARNERS, RESULT_SORT);

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Link href="/dashboard/grades" className="hover:text-foreground">
            Grades
          </Link>
          <ChevronRight className="h-4 w-4" />
          <span>
            {data?.course.title ?? 'Course'}
          </span>
          <ChevronRight className="h-4 w-4" />
          <span className="font-medium text-foreground">Results</span>
        </div>
        <div>
          <h1 className="text-2xl font-semibold">Course Results</h1>
          {data ? <p className="mt-1 text-sm text-muted-foreground">
            {data.summary.filteredCount} of {data.summary.totalLearners} learners ·{' '}
            {data.course.quizCount} quizzes · {data.course.assignmentCount} assignments
          </p> : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <Select
          value={enrollmentType}
          onValueChange={(value) =>
            setEnrollmentType(value as CourseResultsEnrollmentFilter)
          }
        >
          <SelectTrigger aria-label="Enrollment type" className="h-9 w-[180px] gap-2 bg-background text-sm shadow-none">
            <UsersRound className="h-4 w-4 shrink-0 text-muted-foreground" />
            <SelectValue placeholder="Enrollment type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All learners</SelectItem>
            <SelectItem value="internal">Internal learners</SelectItem>
            <SelectItem value="public">Public learners</SelectItem>
          </SelectContent>
        </Select>

        <div className="max-w-full overflow-x-auto">
          <div role="group" aria-label="Filter by result status" className="inline-flex min-w-max items-center gap-0.5 rounded-md bg-muted/70 p-1">
            {STATUS_FILTERS.map((filter) => (
              <button key={filter.value} type="button" aria-pressed={status === filter.value} onClick={() => setStatus(filter.value)} className={cn('h-7 whitespace-nowrap rounded px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', status === filter.value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <DashboardTableSurface>
        {isPending ? (
          <DashboardTableSkeleton headers={RESULT_HEADERS} />
        ) : isError || !data ? (
          <div className="space-y-3 px-6 py-12 text-center text-sm text-muted-foreground">
            <p>Unable to load course results.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>Retry</Button>
          </div>
        ) : data.learners.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">
            No learners match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b bg-muted/30 text-left">
                <tr>
                  <DashboardSortHeader label="Student" columnKey="student" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Type" columnKey="type" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Progress" columnKey="progress" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Quiz Avg" columnKey="quiz" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Assignment Avg" columnKey="assignment" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Overall" columnKey="overall" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Completed" columnKey="completed" sort={sort} onSort={toggleSort} />
                  <DashboardSortHeader label="Status" columnKey="status" sort={sort} onSort={toggleSort} />
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((learner: CourseLearnerResultRow) => (
                  <tr key={learner.learnerId} className="border-b last:border-b-0">
                    <td className="px-4 py-3">
                      <Link href={`/dashboard/grades/${encodeURIComponent(courseSlug)}/${encodeURIComponent(learner.learnerId)}`} className="inline-block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        <ModernPersonCell name={learner.name} email={learner.email} profileImage={learner.profileImage} />
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <DashboardLearnerType internal={learner.enrollmentType === 'INTERNAL'} />
                    </td>
                    <td className="px-4 py-3">{Math.round(learner.progress)}%</td>
                    <td className="px-4 py-3">{formatPercent(learner.quizAverage)}</td>
                    <td className="px-4 py-3">{formatPercent(learner.assignmentAverage)}</td>
                    <td className="px-4 py-3 font-medium">
                      {formatPercent(learner.overallAverage)}
                    </td>
                    <td className="px-4 py-3">
                      {learner.completed ? 'Yes' : 'No'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge completed={learner.completed} passed={learner.passed} />
                    </td>
                    <td className="px-4 py-3">
                      <TableRowActions secondary={[{ label: 'View results', href: `/dashboard/grades/${encodeURIComponent(courseSlug)}/${encodeURIComponent(learner.learnerId)}`, icon: Eye }]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DashboardTableSurface>
    </div>
  );
}
