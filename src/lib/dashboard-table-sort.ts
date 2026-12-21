export type DashboardSortValue = string | number | boolean | null | undefined;
export type DashboardSortState<Key extends string> = { key: Key; direction: 'asc' | 'desc' } | null;

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function sortDashboardRows<Row, Key extends string>(
  rows: Row[],
  accessors: Record<Key, (row: Row) => DashboardSortValue>,
  sort: DashboardSortState<Key>,
): Row[] {
  if (!sort) return rows;
  const accessor = accessors[sort.key];
  return rows.map((row, index) => ({ row, index, value: accessor(row) })).sort((a, b) => {
    const aMissing = a.value == null || (typeof a.value === 'number' && Number.isNaN(a.value));
    const bMissing = b.value == null || (typeof b.value === 'number' && Number.isNaN(b.value));
    if (aMissing || bMissing) return aMissing === bMissing ? a.index - b.index : aMissing ? 1 : -1;
    const comparison = typeof a.value === 'number' && typeof b.value === 'number'
      ? a.value - b.value
      : typeof a.value === 'boolean' && typeof b.value === 'boolean'
        ? Number(a.value) - Number(b.value)
        : collator.compare(String(a.value), String(b.value));
    return (sort.direction === 'asc' ? comparison : -comparison) || a.index - b.index;
  }).map(({ row }) => row);
}
