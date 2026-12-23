'use client';

import { ModernTablePagination } from '@/components/dashboard/shared/modern-table';

interface CoursesPaginationFooterProps {
  total: number;
  page: number;
  totalPages: number;
  limit: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
}

export function CoursesPaginationFooter({
  total,
  page,
  totalPages,
  limit,
  onPageChange,
  isLoading,
}: CoursesPaginationFooterProps) {
  return (
    <ModernTablePagination
      page={page}
      totalPages={totalPages}
      total={total}
      limit={limit}
      onPageChange={onPageChange}
      isLoading={isLoading}
      className="border-t border-border pt-4"
      hideWhenSinglePage
    />
  );
}