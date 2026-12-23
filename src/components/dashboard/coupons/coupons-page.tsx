'use client';

import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Plus, Tag } from 'lucide-react';
import { RoleGuard } from '@/guards/role-guard';
import { PageHeader } from '@/components/dashboard/page-header';
import { Button } from '@/components/ui/button';
import {
  DashboardTableSkeleton,
  DashboardTableSurface,
  ModernStatusBadge,
  ModernTablePagination,
  ModernTableToolbar,
} from '@/components/dashboard/shared/modern-table';
import { CouponFormModal } from '@/components/dashboard/coupons/coupon-form-modal';
import {
  useActivateCoupon,
  useCouponsList,
  useDeactivateCoupon,
  useDeleteCoupon,
} from '@/hooks/use-coupons';
import { UserRole } from '@/types/enum';
import type { CouponRecord } from '@/types/coupon';

const COUPON_ROLES = [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN];
const PAGE_SIZE = 10;
const HEADERS = ['Code', 'Discount', 'Courses', 'Status', 'Valid', 'Usage', 'Actions'];

function statusTone(status: CouponRecord['status']) {
  if (status === 'ACTIVE') return 'success' as const;
  if (status === 'EXPIRED') return 'danger' as const;
  if (status === 'NOT_STARTED') return 'warning' as const;
  return 'neutral' as const;
}

function discountLabel(coupon: CouponRecord) {
  return coupon.discountType === 'PERCENTAGE'
    ? `${coupon.discountValue}%`
    : `${coupon.discountValue.toLocaleString()} off`;
}

export function CouponsPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const listParams = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      ...(search ? { searchq: search } : {}),
    }),
    [page, search],
  );

  const { data, isPending, isFetching } = useCouponsList(listParams);
  const activateCoupon = useActivateCoupon();
  const deactivateCoupon = useDeactivateCoupon();
  const deleteCoupon = useDeleteCoupon();

  const coupons = data?.data ?? [];
  const pagination = data?.pagination;
  const showSkeleton = isPending || (isFetching && coupons.length === 0);

  return (
    <RoleGuard allowedRoles={COUPON_ROLES}>
      <div className="space-y-6">
        <PageHeader
          title="Coupons"
          description="Create institution discount codes for selected paid courses."
          actions={
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New coupon
            </Button>
          }
        />

        <ModernTableToolbar
          className="rounded-xl border border-border/80 bg-card shadow-sm"
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Search coupon codes..."
        />

        <DashboardTableSurface className="rounded-xl border border-border/80 bg-card shadow-sm">
          {showSkeleton ? (
            <DashboardTableSkeleton headers={HEADERS} />
          ) : coupons.length === 0 ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 p-8 text-center">
              <Tag className="h-10 w-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {search ? 'No coupons match your search.' : 'No coupons yet. Create one for your courses.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr>
                    {HEADERS.map((header) => (
                      <th key={header} scope="col">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((coupon: CouponRecord) => (
                    <tr key={coupon.id}>
                      <td className="font-semibold">{coupon.code}</td>
                      <td>{discountLabel(coupon)}</td>
                      <td>{coupon.courses.length} course(s)</td>
                      <td>
                        <ModernStatusBadge label={coupon.status} tone={statusTone(coupon.status)} />
                      </td>
                      <td className="text-muted-foreground">
                        {coupon.startsAt ? format(new Date(coupon.startsAt), 'MMM d, yyyy') : '—'}
                        {' → '}
                        {coupon.expiresAt ? format(new Date(coupon.expiresAt), 'MMM d, yyyy') : '—'}
                      </td>
                      <td>
                        {coupon.totalUsed}
                        {coupon.maxTotalUses != null ? ` / ${coupon.maxTotalUses}` : ''}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-2">
                          {coupon.isActive ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={deactivateCoupon.isPending}
                              onClick={() => deactivateCoupon.mutate(coupon.id)}
                            >
                              Deactivate
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={activateCoupon.isPending}
                              onClick={() => activateCoupon.mutate(coupon.id)}
                            >
                              Activate
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={deleteCoupon.isPending}
                            onClick={() => deleteCoupon.mutate(coupon.id)}
                          >
                            Archive
                          </Button>
                        </div>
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
              isLoading={isFetching && coupons.length === 0}
            />
          ) : null}
        </DashboardTableSurface>

        <CouponFormModal open={createOpen} onOpenChange={setCreateOpen} />
      </div>
    </RoleGuard>
  );
}