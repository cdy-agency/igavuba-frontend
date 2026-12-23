'use client';

import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ShieldCheck, UserCircle2 } from 'lucide-react';
import { RoleGuard } from '@/guards/role-guard';
import { UserRole } from '@/types/enum';
import { PageHeader } from '@/components/dashboard/page-header';
import { Button } from '@/components/ui/button';
import {
  DashboardTableSkeleton,
  DashboardTableSurface,
  ModernFilterSelect,
  ModernFilterTabs,
  ModernTablePagination,
  ModernTableToolbar,
} from '@/components/dashboard/shared/modern-table';
import { getAuditLogs } from '@/api/audit.api';
import type { AuditLogEntry } from '@/types/audit';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 12;

type StatusFilter = AuditLogEntry['status'] | 'ALL';
type CategoryFilter = AuditLogEntry['category'] | 'ALL';

const CATEGORY_OPTIONS: Array<{ value: CategoryFilter; label: string }> = [
  { value: 'ALL', label: 'All categories' },
  { value: 'AUTHENTICATION', label: 'Authentication' },
  { value: 'INSTITUTION', label: 'Institution' },
  { value: 'LECTURER', label: 'Lecturer' },
  { value: 'STUDENT', label: 'Student' },
  { value: 'COURSE', label: 'Course' },
  { value: 'PAYMENT', label: 'Payment' },
  { value: 'SYSTEM', label: 'System' },
];

function formatDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
      });
}

function statusTone(status: AuditLogEntry['status']) {
  switch (status) {
    case 'FAILED':
      return 'border-red-200 bg-red-100 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300';
    case 'PENDING':
      return 'border-amber-200 bg-amber-100 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300';
    default:
      return 'border-emerald-200 bg-emerald-100 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300';
  }
}

export function AuditLogsPage() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const filterCount = useMemo(() => {
    let count = 0;
    if (categoryFilter !== 'ALL') count += 1;
    return count;
  }, [categoryFilter]);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: [
      'audit-logs',
      {
        page,
        search: debouncedQuery || undefined,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        category: categoryFilter === 'ALL' ? undefined : categoryFilter,
      },
    ],
    queryFn: () =>
      getAuditLogs({
        page,
        limit: PAGE_SIZE,
        search: debouncedQuery || undefined,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        category: categoryFilter === 'ALL' ? undefined : categoryFilter,
      }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });

  const logs: AuditLogEntry[] = data?.data ?? [];
  const pagination = data?.pagination;
  const isTableLoading = isLoading || (isFetching && logs.length === 0);
  const statusTabs = useMemo(
    () => [
      { value: 'ALL' as const, label: 'All' },
      { value: 'SUCCESS' as const, label: 'Success' },
      { value: 'FAILED' as const, label: 'Failed' },
      { value: 'PENDING' as const, label: 'Pending' },
    ],
    [],
  );
  const HEADERS = ['Time', 'Actor', 'Action', 'Entity', 'Status'];

  return (
    <RoleGuard allowedRoles={[UserRole.SUPER_ADMIN]}>
      <div className="space-y-6">
        <PageHeader
          title="Audit Logs"
          description="Review privileged business actions taken across the learning platform."
          badge="Super Admin"
        />

        <div className="space-y-3">
          <ModernFilterTabs
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value);
              setPage(1);
            }}
            items={statusTabs.map((tab) => ({ ...tab, count: null }))}
          />

          <ModernTableToolbar
            className="rounded-xl border border-border/80 bg-card shadow-sm"
            searchValue={query}
            onSearchChange={setQuery}
            searchPlaceholder="Search actor, action, institution..."
            filterCount={filterCount}
            onClearFilters={() => setCategoryFilter('ALL')}
            filters={
              <ModernFilterSelect
                label="Category"
                value={categoryFilter}
                onValueChange={(value) => {
                  setCategoryFilter(value as CategoryFilter);
                  setPage(1);
                }}
                options={CATEGORY_OPTIONS}
              />
            }
            actions={
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                Refresh
              </Button>
            }
          />

          <DashboardTableSurface className="rounded-xl border border-border/80 bg-card shadow-sm">
            {isTableLoading ? (
              <DashboardTableSkeleton headers={HEADERS} rows={6} />
            ) : logs.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-muted-foreground">
                No audit logs match your current filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr>
                      <th scope="col">Time</th>
                      <th scope="col">Actor</th>
                      <th scope="col">Action</th>
                      <th scope="col">Entity</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((entry) => (
                      <tr key={entry.id}>
                        <td className="whitespace-nowrap text-[13px] text-muted-foreground">
                          {formatDate(entry.createdAt)}
                        </td>
                        <td>
                          <div className="flex items-start gap-2">
                            <UserCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            <div className="flex flex-col gap-0">
                              <span className="font-medium text-sm text-foreground">
                                {entry.actorName || 'System'}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                {entry.actorRole || '—'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="text-sm font-medium">{entry.action}</div>
                          <div className="text-[11px] text-muted-foreground">{entry.category}</div>
                        </td>
                        <td>
                          <div className="text-sm font-medium">
                            {entry.entityName || entry.entityType || '—'}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {entry.institutionName || 'Global'}
                          </div>
                        </td>
                        <td>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide',
                              statusTone(entry.status),
                            )}
                          >
                            <ShieldCheck className="h-3 w-3" aria-hidden />
                            {entry.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {pagination ? (
              <ModernTablePagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                limit={pagination.limit}
                onPageChange={setPage}
                isLoading={isFetching && logs.length === 0}
              />
            ) : null}
          </DashboardTableSurface>
        </div>
      </div>
    </RoleGuard>
  );
}