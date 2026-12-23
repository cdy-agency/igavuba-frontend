'use client';

import { useMemo, useState } from 'react';
import { sortDashboardRows, type DashboardSortState, type DashboardSortValue } from '@/lib/dashboard-table-sort';

export function useDashboardTableSort<Row, Key extends string>(
  rows: Row[],
  accessors: Record<Key, (row: Row) => DashboardSortValue>,
) {
  const [sort, setSort] = useState<DashboardSortState<Key>>(null);
  const sortedRows = useMemo(() => sortDashboardRows(rows, accessors, sort), [rows, accessors, sort]);

  const toggleSort = (key: Key) => setSort((current) => ({
    key,
    direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc',
  }));

  return { sortedRows, sort, toggleSort };
}
