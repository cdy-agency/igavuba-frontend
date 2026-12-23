'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { BookOpen, Eye, FilePenLine } from 'lucide-react';
import { RoleGuard } from '@/guards/role-guard';
import { UserRole } from '@/types/enum';
import { PageHeader } from '@/components/dashboard/page-header';
import { Badge } from '@/components/ui/badge';
import { useCourseReviewQueue } from '@/hooks/use-course-review';
import { useCourseRevisionQueue } from '@/hooks/use-course-revision';
import { useAuthReady } from '@/hooks/use-auth-ready';
import { CourseLifecycleStatus, COURSE_LIFECYCLE_LABELS } from '@/types/course-status';
import { CourseRevisionStatus, COURSE_REVISION_LABELS } from '@/types/course-revision';
import { getCourseStatusClassName } from '@/lib/course-utils';
import { getCourseLifecycleLabel } from '@/lib/status-utils';
import { getRevisionBadgeClassName } from '@/lib/course-revision-feedback-context';
import type { CourseReviewQueueItem } from '@/types/course-review';
import type { CourseRevisionQueueItem } from '@/types/course-revision';
import {
  DashboardActionGroup,
  DashboardActionIconButton,
} from '@/components/dashboard/dashboard-action-icon-button';
import {
  DashboardTableSkeleton,
  DashboardTableSurface,
  ModernFilterSelect,
  ModernFilterTabs,
  ModernTablePagination,
  ModernTableToolbar,
} from '@/components/dashboard/shared/modern-table';
import { cn } from '@/lib/utils';

const REVIEW_ROLES = [UserRole.INSTITUTION_ADMIN, UserRole.CONTENT_REVIEWER];

type QueueTab = 'initial' | 'revisions';

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function getCourseInitials(title: string) {
  return title
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function CourseQueueIcon({ title }: { title: string }) {
  const initials = getCourseInitials(title);

  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-primary/15 bg-primary/8 text-xs font-semibold text-primary">
      {initials || <BookOpen className="h-4 w-4" />}
    </div>
  );
}

export function CourseReviewsPage() {
  const authReady = useAuthReady();
  const [tab, setTab] = useState<QueueTab>('initial');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>('UNDER_REVIEW');
  const [page, setPage] = useState(1);

  const initialParams = useMemo(
    () => ({
      page,
      limit: 10,
      search: search.trim() || undefined,
      status: status === 'ALL' ? undefined : (status as CourseLifecycleStatus),
    }),
    [page, search, status],
  );

  const revisionParams = useMemo(
    () => ({
      page,
      limit: 10,
      search: search.trim() || undefined,
      status: status === 'ALL' ? undefined : (status as CourseRevisionStatus),
    }),
    [page, search, status],
  );

  const {
    data: initialData,
    isPending: initialPending,
    isFetching: initialFetching,
  } = useCourseReviewQueue(initialParams, authReady && tab === 'initial');
  const {
    data: revisionData,
    isPending: revisionPending,
    isFetching: revisionFetching,
  } = useCourseRevisionQueue(revisionParams, authReady && tab === 'revisions');

  const isPending = tab === 'initial' ? initialPending : revisionPending;
  const isFetching = tab === 'initial' ? initialFetching : revisionFetching;
  const data = tab === 'initial' ? initialData : revisionData;
  const initialRows = initialData?.data ?? [];
  const revisionRows = revisionData?.data ?? [];
  const rows = tab === 'initial' ? initialRows : revisionRows;

  const handleTabChange = (nextTab: QueueTab) => {
    setTab(nextTab);
    setPage(1);
    setStatus('UNDER_REVIEW');
  };

  const statusOptions =
    tab === 'initial'
      ? [
          { value: 'ALL', label: 'All statuses' },
          { value: CourseLifecycleStatus.UNDER_REVIEW, label: COURSE_LIFECYCLE_LABELS[CourseLifecycleStatus.UNDER_REVIEW] },
          { value: CourseLifecycleStatus.CHANGES_REQUESTED, label: COURSE_LIFECYCLE_LABELS[CourseLifecycleStatus.CHANGES_REQUESTED] },
          { value: CourseLifecycleStatus.APPROVED, label: COURSE_LIFECYCLE_LABELS[CourseLifecycleStatus.APPROVED] },
        ]
      : [
          { value: 'ALL', label: 'All statuses' },
          { value: CourseRevisionStatus.UNDER_REVIEW, label: COURSE_REVISION_LABELS[CourseRevisionStatus.UNDER_REVIEW] },
          { value: CourseRevisionStatus.CHANGES_REQUESTED, label: COURSE_REVISION_LABELS[CourseRevisionStatus.CHANGES_REQUESTED] },
        ];

  const filterCount = status === 'ALL' ? 0 : 1;
  const HEADERS = ['Course', 'Owner', 'Institution', 'Submitted', 'Status', 'Actions'];

  return (
    <RoleGuard allowedRoles={REVIEW_ROLES}>
      <div className="space-y-6">
        <PageHeader
          title="Course Reviews"
          description="Review new course submissions and pending revisions for published courses."
        />

        <ModernFilterTabs
          value={tab}
          onChange={handleTabChange}
          items={[
            {
              value: 'initial' as const,
              label: 'New submissions',
              count: tab === 'initial' ? data?.pagination?.total ?? null : null,
            },
            {
              value: 'revisions' as const,
              label: 'Pending revisions',
              count: tab === 'revisions' ? data?.pagination?.total ?? null : null,
            },
          ]}
        />

        <ModernTableToolbar
          className="rounded-xl border border-border/80 bg-card shadow-sm"
          searchValue={search}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          searchPlaceholder="Search by course title..."
          filterCount={filterCount}
          onClearFilters={() => setStatus('UNDER_REVIEW')}
          filters={
            <ModernFilterSelect
              label="Status"
              value={status}
              onValueChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
              options={statusOptions}
            />
          }
        />

        <DashboardTableSurface className="rounded-xl border border-border/80 bg-card shadow-sm">
          {isPending || (isFetching && rows.length === 0) ? (
            <DashboardTableSkeleton headers={HEADERS} rows={6} />
          ) : rows.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-muted-foreground">
              {tab === 'initial'
                ? 'No courses in the review queue.'
                : 'No pending revisions.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr>
                    {HEADERS.map((header) => (
                      <th key={header} scope="col" className={header === 'Actions' ? 'text-right' : undefined}>
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tab === 'initial'
                    ? initialRows.map((course: CourseReviewQueueItem, index: number) => (
                        <tr
                          key={course.id}
                          className={cn(
                            'border-b border-border/60 transition-colors last:border-b-0',
                            index % 2 === 1 ? 'bg-primary/[0.03]' : 'bg-background',
                          )}
                        >
                          <td className="px-4 py-4">
                            <div className="flex min-w-[12rem] items-center gap-3">
                              <CourseQueueIcon title={course.title} />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-foreground">
                                  {course.title}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {course.slug}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <p className="text-sm text-foreground">{course.owner.name ?? '—'}</p>
                            <p className="text-xs text-muted-foreground">{course.owner.email}</p>
                          </td>
                          <td className="px-4 py-4 text-muted-foreground">
                            {course.institution.name}
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-muted-foreground">
                            {formatDate(course.submittedForReviewAt)}
                          </td>
                          <td className="px-4 py-4">
                            <Badge
                              variant="outline"
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                getCourseStatusClassName(course.status),
                              )}
                            >
                              {getCourseLifecycleLabel(course.status)}
                            </Badge>
                          </td>
                          <td className="px-4 py-4">
                            <DashboardActionGroup className="justify-end">
                              <DashboardActionIconButton
                                label="Review"
                                icon={Eye}
                                variant="primary"
                                href={`/dashboard/course-reviews/${course.slug}`}
                              />
                            </DashboardActionGroup>
                          </td>
                        </tr>
                      ))
                    : revisionRows.map((course: CourseRevisionQueueItem, index: number) => (
                        <tr
                          key={course.id}
                          className={cn(
                            'border-b border-border/60 transition-colors last:border-b-0',
                            index % 2 === 1 ? 'bg-primary/[0.03]' : 'bg-background',
                          )}
                        >
                          <td className="px-4 py-4">
                            <div className="flex min-w-[12rem] items-center gap-3">
                              <CourseQueueIcon title={course.title} />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-foreground">
                                  {course.title}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {course.slug}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <p className="text-sm text-foreground">{course.owner.name ?? '—'}</p>
                            <p className="text-xs text-muted-foreground">{course.owner.email}</p>
                          </td>
                          <td className="px-4 py-4 text-muted-foreground">
                            {course.institution.name}
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap text-muted-foreground">
                            {formatDate(course.submittedForReviewAt)}
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap gap-1.5">
                              <Badge
                                variant="outline"
                                className="rounded-full border-success/30 bg-success/10 px-2.5 py-0.5 text-[11px] font-semibold text-success"
                              >
                                Published
                              </Badge>
                              {course.revisionStatus ? (
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                    getRevisionBadgeClassName(course.revisionStatus),
                                  )}
                                >
                                  {COURSE_REVISION_LABELS[course.revisionStatus]}
                                </Badge>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <DashboardActionGroup className="justify-end">
                              <DashboardActionIconButton
                                label="Review revision"
                                icon={FilePenLine}
                                variant="primary"
                                href={`/dashboard/course-reviews/${course.slug}?type=revision`}
                              />
                            </DashboardActionGroup>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          )}

          {data?.pagination ? (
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
    </RoleGuard>
  );
}
