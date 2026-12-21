'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { MoveRight, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { DepartmentIcon } from '@/components/dashboard/departments/department-icon';
import { EditDepartmentModal } from '@/components/dashboard/departments/edit-department-modal';
import { DeleteDepartmentDialog } from '@/components/dashboard/departments/delete-department-dialog';
import { AssignDepartmentCoursesModal } from '@/components/dashboard/departments/assign-department-courses-modal';
import { DeleteDialog } from '@/components/dialog/delete-dialog';
import { useDashboard } from '@/contexts/dashboard-context';
import { useDepartmentsList } from '@/hooks/use-departments';
import { deleteDepartment as deleteDepartmentApi } from '@/api/department.api';
import { getApiErrorMessage } from '@/lib/auth';
import { toast } from '@/lib/toast';
import type { Department } from '@/types/department.types';
import { UserRole } from '@/types/enum';
import { DashboardSortHeader, DashboardTableSkeleton, DashboardTableSurface, ModernTablePagination } from '@/components/dashboard/shared/modern-table';
import { TableRowActions } from '@/components/dashboard/shared/table-row-actions';
import type { DashboardSortState } from '@/lib/dashboard-table-sort';
import type { ListDepartmentsQuery } from '@/types/department.types';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;
type DepartmentSortKey = NonNullable<ListDepartmentsQuery['sortBy']>;

export function DepartmentsTable() {
  const { role } = useDashboard();
  const canManage = role === UserRole.INSTITUTION_ADMIN;
  const canAssignCourses = canManage || role === UserRole.LECTURER;
  const isSuperAdmin = role === UserRole.SUPER_ADMIN;

  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<DashboardSortState<DepartmentSortKey>>({ key: 'name', direction: 'asc' });
  const [searchInput, setSearchInput] = useState('');
  const [searchq, setSearchq] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editDepartment, setEditDepartment] = useState<Department | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);
  const [assignDepartment, setAssignDepartment] = useState<Department | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const queryClient = useQueryClient();

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;

    const results = await Promise.allSettled(
      selectedIds.map((id) => deleteDepartmentApi(id)),
    );

    const hasError = results.some((result) => result.status === 'rejected');
    if (hasError) {
      const firstError = results.find(
        (result): result is PromiseRejectedResult => result.status === 'rejected',
      );
      toast.error(
        getApiErrorMessage(
          firstError?.reason,
          'Unable to delete selected departments.',
        ),
      );
    } else {
      toast.success(
        `Deleted ${selectedIds.length} selected department${
          selectedIds.length === 1 ? '' : 's'
        } successfully.`,
      );
    }

    setSelectedIds([]);
    setBulkDeleteOpen(false);
    queryClient.invalidateQueries({ queryKey: ['departments'] });
    queryClient.invalidateQueries({ queryKey: ['lecturers', 'departments'] });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchq(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const queryParams = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      searchq: searchq || undefined,
      sortBy: sort?.key,
      sortDirection: sort?.direction,
    }),
    [page, searchq, sort],
  );

  const { data, isPending, isFetching, isError, error, refetch } = useDepartmentsList(queryParams);
  const departments = data?.data ?? [];
  const pagination = data?.pagination;
  const toggleSort = (key: DepartmentSortKey) => {
    setSort((current) => ({ key, direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc' }));
    setPage(1);
  };

  const allSelected =
    departments.length > 0 &&
    departments.every((row: Department) => selectedIds.includes(row.id));

  const toggleAll = (checked: boolean) => {
    setSelectedIds(checked ? departments.map((row: Department) => row.id) : []);
  };

  const toggleOne = (id: string, checked: boolean) => {
    setSelectedIds((current) =>
      checked ? [...current, id] : current.filter((value) => value !== id),
    );
  };

  return (
    <>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search departments..."
              aria-label="Search departments"
              className="h-9 bg-background pl-9 text-sm shadow-none"
            />
          </div>
          {canManage && selectedIds.length > 0 ? (
            <Button variant="destructive" onClick={() => setBulkDeleteOpen(true)}>
              Delete all selected
            </Button>
          ) : null}
        </div>

        <DashboardTableSurface>
          {isPending || isFetching ? (
            <DashboardTableSkeleton headers={[...(canManage ? ['Select'] : []), 'Name', ...(isSuperAdmin ? ['Institution'] : []), 'Lecturers', 'Courses', 'Created', ...(canAssignCourses ? ['Actions'] : [])]} />
          ) : isError ? (
            <div className="space-y-3 px-6 py-12 text-center text-sm text-muted-foreground">
              <p>{getApiErrorMessage(error, 'Unable to load departments.')}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>Retry</Button>
            </div>
          ) : departments.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-muted-foreground">
              {canManage
                ? 'No departments yet. Create one to assign lecturers and courses.'
                : 'No departments found.'}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="text-left">
                    <tr>
                      {canManage ? (
                        <th className="w-12 px-4 py-3">
                          <Checkbox
                            checked={allSelected}
                            onCheckedChange={(checked) => toggleAll(Boolean(checked))}
                            aria-label="Select all departments"
                          />
                        </th>
                      ) : null}
                    <DashboardSortHeader label="Name" columnKey="name" sort={sort} onSort={toggleSort} />
                    {isSuperAdmin ? (
                      <DashboardSortHeader label="Institution" columnKey="institution" sort={sort} onSort={toggleSort} />
                    ) : null}
                    <DashboardSortHeader label="Lecturers" columnKey="lecturers" sort={sort} onSort={toggleSort} />
                    <DashboardSortHeader label="Courses" columnKey="courses" sort={sort} onSort={toggleSort} />
                    <DashboardSortHeader label="Created" columnKey="created" sort={sort} onSort={toggleSort} />
                    {canAssignCourses ? (
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {departments.map((row: Department) => (
                    <tr
                      key={row.id}
                      className={cn(
                        'border-b border-border/60 transition-colors last:border-b-0',
                        selectedIds.includes(row.id) && 'bg-primary/[0.06]',
                      )}
                    >
                      {canManage ? (
                        <td className="px-4 py-4">
                          <Checkbox
                            checked={selectedIds.includes(row.id)}
                            onCheckedChange={(checked) => toggleOne(row.id, Boolean(checked))}
                            aria-label={`Select ${row.name}`}
                          />
                        </td>
                      ) : null}
                      <td className="px-4 py-4">
                        <div className="flex min-w-[12rem] items-center gap-3">
                          <DepartmentIcon name={row.name} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">{row.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{row.slug}</p>
                          </div>
                        </div>
                      </td>
                      {isSuperAdmin ? (
                        <td className="px-4 py-4 text-muted-foreground">
                          {row.institution?.name ?? '—'}
                        </td>
                      ) : null}
                      <td className="px-4 py-4">
                        <span className="tabular-nums">{row.lecturersCount}</span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="tabular-nums">{row.coursesCount}</span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-muted-foreground">
                        {format(new Date(row.createdAt), 'MMM d, yyyy')}
                      </td>
                      {canAssignCourses ? (
                        <td className="px-4 py-4">
                          <TableRowActions
                            onEdit={canManage ? () => setEditDepartment(row) : undefined}
                            onDelete={canManage ? () => setDeleteTarget(row) : undefined}
                            secondary={[{ label: canManage ? 'Manage courses' : 'Assign courses', icon: MoveRight, onSelect: () => setAssignDepartment(row) }]}
                          />
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pagination ? <ModernTablePagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} limit={pagination.limit} onPageChange={setPage} /> : null}
          </>
          )}
        </DashboardTableSurface>
      </div>

      {canAssignCourses ? (
        <>
          <AssignDepartmentCoursesModal
            open={Boolean(assignDepartment)}
            onOpenChange={(open) => {
              if (!open) setAssignDepartment(null);
            }}
            department={assignDepartment}
          />
          {canManage ? (
            <>
              <EditDepartmentModal
                department={editDepartment}
                open={Boolean(editDepartment)}
                onOpenChange={(open) => {
                  if (!open) setEditDepartment(null);
                }}
              />
              <DeleteDepartmentDialog
                department={deleteTarget}
                open={Boolean(deleteTarget)}
                onOpenChange={(open) => {
                  if (!open) setDeleteTarget(null);
                }}
              />
              <DeleteDialog
                isOpen={bulkDeleteOpen}
                onOpenChange={setBulkDeleteOpen}
                title="Delete selected departments"
                description={`Are you sure you want to delete ${selectedIds.length} selected departments? This action cannot be undone.`}
                confirmText={`Delete ${selectedIds.length}`}
                onConfirm={handleBulkDelete}
              />
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}
