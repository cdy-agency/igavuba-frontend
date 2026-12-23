'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Eye } from 'lucide-react';
import { PageHeader } from '@/components/dashboard/page-header';
import { RoleGuard } from '@/guards/role-guard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useInstitutionPayments } from '@/hooks/use-payments';
import {
  DashboardTableSkeleton,
  DashboardTableSurface,
  ModernTablePagination,
} from '@/components/dashboard/shared/modern-table';
import { useAuthReady } from '@/hooks/use-auth-ready';
import { UserRole } from '@/types/enum';
import type { PaymentRecord, PaymentRecordStatus } from '@/types/payment';
import { cn } from '@/lib/utils';
import {
  DashboardActionGroup,
  DashboardActionIconButton,
} from '@/components/dashboard/dashboard-action-icon-button';

const ADMIN_ROLES = [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN];

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function statusBadgeClass(status: PaymentRecordStatus) {
  switch (status) {
    case 'APPROVED':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300';
    case 'REJECTED':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
    default:
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300';
  }
}

function InstitutionPaymentsPanel() {
  const authReady = useAuthReady();
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const { data, isPending, isError, isFetching } = useInstitutionPayments(
    authReady ? { page, limit: PAGE_SIZE } : undefined,
    authReady,
  );

  const paymentHeaders = ['Student', 'Course', 'Amount', 'Method', 'Status', 'Submitted', 'Actions'];
  const payments = data?.data ?? [];
  const pagination = data?.pagination;
  const showTableSkeleton = !authReady || isPending || (isFetching && payments.length === 0);

  if (!authReady || showTableSkeleton) {
    return (
      <DashboardTableSurface className="rounded-xl border border-border/80 bg-card shadow-sm">
        <DashboardTableSkeleton headers={paymentHeaders} rows={5} />
      </DashboardTableSurface>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-6 text-sm text-destructive">
        Unable to load payments.
      </div>
    );
  }

  return (
    <DashboardTableSurface className="rounded-xl border border-border/80 bg-card shadow-sm">
      {payments.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-muted-foreground">
          No payments submitted yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Course</th>
                <th scope="col">Amount</th>
                <th scope="col">Method</th>
                <th scope="col">Status</th>
                <th scope="col">Submitted</th>
                <th scope="col" className="text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment: PaymentRecord) => (
                <tr key={payment.id}>
                  <td>
                    <div className="font-medium">{payment.student.name}</div>
                    <div className="text-xs text-muted-foreground">{payment.student.email}</div>
                  </td>
                  <td>{payment.course.title}</td>
                  <td>
                    {payment.amount.toLocaleString()} {payment.currency}
                  </td>
                  <td>{payment.paymentMethod.replace('_', ' ')}</td>
                  <td>
                    <Badge className={cn('font-medium', statusBadgeClass(payment.status))}>
                      {payment.status}
                    </Badge>
                  </td>
                  <td>{formatDate(payment.createdAt)}</td>
                  <td className="text-right">
                    <DashboardActionGroup className="justify-end">
                      <DashboardActionIconButton
                        label="Review payment"
                        icon={Eye}
                        variant="primary"
                        href={`/dashboard/payments/${payment.id}`}
                      />
                    </DashboardActionGroup>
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
          isLoading={isFetching && payments.length === 0}
        />
      ) : null}
    </DashboardTableSurface>
  );
}

export function InstitutionPaymentsPage() {
  return (
    <RoleGuard allowedRoles={ADMIN_ROLES}>
      <div className="space-y-6">
        <PageHeader
          title="Payments"
          description="Review learner payment proofs and activate course access after approval."
        />
        <InstitutionPaymentsPanel />
      </div>
    </RoleGuard>
  );
}
