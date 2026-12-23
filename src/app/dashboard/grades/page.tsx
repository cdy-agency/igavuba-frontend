'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BarChart3, CircleHelp } from 'lucide-react';
import { RoleGuard } from '@/guards/role-guard';
import { Button } from '@/components/ui/button';
import { DashboardSortHeader, DashboardStatus, DashboardTableSkeleton, DashboardTableSurface, ModernTablePagination, ModernTableToolbar } from '@/components/dashboard/shared/modern-table';
import { CourseThumbnail } from '@/components/dashboard/courses/course-thumbnail';
import { TableRowActions } from '@/components/dashboard/shared/table-row-actions';
import { useGradebookSummary } from '@/hooks/use-course-results';
import type { GradebookCourse, GradebookSortKey } from '@/types/course-results.types';
import type { DashboardSortState } from '@/lib/dashboard-table-sort';
import { UserRole } from '@/types/enum';

const GRADES_ROLES = [UserRole.INSTITUTION_ADMIN, UserRole.LECTURER];
const HEADERS = ['Course', 'Status', 'Level', 'Submissions', 'Last updated', 'Actions'];

function GradesHubContent() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<DashboardSortState<GradebookSortKey>>({ key: 'updatedAt', direction: 'desc' });

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const { data, isPending, isError, isPlaceholderData, refetch } = useGradebookSummary({
    page, limit: 20, search: debouncedSearch || undefined,
    sortBy: sort?.key ?? 'updatedAt', sortDirection: sort?.direction ?? 'desc',
  });
  const courses: GradebookCourse[] = data?.data ?? [];
  const toggleSort = (key: GradebookSortKey) => {
    setSort((current) => ({ key, direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc' }));
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Course Results</h1>
        {data ? <p className="mt-1 text-sm text-muted-foreground">{data.pagination.total} courses</p> : null}
      </div>

      <ModernTableToolbar
        className="rounded-xl border border-border/80 bg-card px-4 shadow-sm"
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search courses..."
      />

      <DashboardTableSurface>
        {isPending || isPlaceholderData ? <DashboardTableSkeleton headers={HEADERS} /> : isError ? (
          <div className="space-y-3 px-6 py-12 text-center text-sm text-muted-foreground">
            <p>Unable to load courses.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>Retry</Button>
          </div>
        ) : courses.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">{debouncedSearch ? 'No courses match your search.' : 'No courses available.'}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead><tr>
                <DashboardSortHeader label="Course" columnKey="title" sort={sort} onSort={toggleSort} />
                <DashboardSortHeader label="Status" columnKey="status" sort={sort} onSort={toggleSort} />
                <DashboardSortHeader label="Level" columnKey="level" sort={sort} onSort={toggleSort} />
                <DashboardSortHeader label="Submissions" columnKey="submissions" sort={sort} onSort={toggleSort} />
                <DashboardSortHeader label="Last updated" columnKey="updatedAt" sort={sort} onSort={toggleSort} />
                <th scope="col" className="text-right">Actions</th>
              </tr></thead>
              <tbody>
                {courses.map((course) => {
                  const href = `/dashboard/grades/${encodeURIComponent(course.slug)}`;
                  return (
                    <tr key={course.id} className="cursor-pointer" onClick={(event) => {
                      if (event.defaultPrevented || window.getSelection()?.toString() || (event.target as HTMLElement).closest('a, button, [data-row-actions]')) return;
                      router.push(href);
                    }}>
                      <td>
                        <Link href={href} className="flex min-w-0 items-start gap-3">
                          <CourseThumbnail
                            thumbnail={course.thumbnail}
                            title={course.title}
                            size="list"
                          />
                          <span className="min-w-0">
                            <span className="font-medium hover:text-primary hover:underline">{course.title}</span>
                            {course.shortDescription ? (
                              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                {course.shortDescription}
                              </p>
                            ) : null}
                          </span>
                        </Link>
                      </td>
                      <td><DashboardStatus label={course.status.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())} tone={course.status === 'PUBLISHED' ? 'success' : 'warning'} /></td>
                      <td className="text-muted-foreground">{course.level ? course.level.toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase()) : '-'}</td>
                      <td>{course.submissionCount === null ? <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" title="A shared assessment cannot be attributed to one course.">Unavailable <CircleHelp className="h-3.5 w-3.5" aria-label="A shared assessment cannot be attributed to one course" /></span> : <span className="font-medium tabular-nums">{course.submissionCount}</span>}</td>
                      <td className="whitespace-nowrap text-muted-foreground">{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(course.updatedAt))}</td>
                      <td data-row-actions>
                        <TableRowActions secondary={[{ label: 'View results', href, icon: BarChart3 }]} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && !isError && !isPlaceholderData ? (
          <ModernTablePagination
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            total={data.pagination.total}
            limit={data.pagination.limit}
            onPageChange={setPage}
          />
        ) : null}
      </DashboardTableSurface>
    </div>
  );
}

export default function GradesPage() {
  return <RoleGuard allowedRoles={GRADES_ROLES}><GradesHubContent /></RoleGuard>;
}
