'use client';

import type { LucideIcon } from 'lucide-react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
} from 'lucide-react';
import { getDashboardPageNumbers } from '@/lib/dashboard-pagination';
import { Button } from '@/components/ui/button';
import type { DashboardSortState } from '@/lib/dashboard-table-sort';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

/** Shared compact surface for semantic tables in dashboard list views. */
export function DashboardTableSurface({ children, className }: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(
      'min-w-0 overflow-hidden',
      '[&_table]:w-full [&_table]:border-collapse [&_table]:text-sm',
      '[&_thead]:border-0 [&_thead]:bg-slate-100 dark:[&_thead]:bg-slate-800',
      '[&_th]:whitespace-nowrap [&_th]:px-3 [&_th]:py-2.5 [&_th]:text-[11px] [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-normal [&_th]:text-muted-foreground',
      '[&_tbody_tr]:border-b [&_tbody_tr]:border-border/70 [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-blue-50/70 dark:[&_tbody_tr:hover]:bg-slate-800/70',
      '[&_td]:px-3 [&_td]:py-3 [&_td]:align-middle',
      className,
    )}>
      {children}
    </div>
  );
}

export function DashboardSortHeader<Key extends string>({ label, columnKey, sort, onSort }: {
  label: string;
  columnKey: Key;
  sort: DashboardSortState<Key>;
  onSort: (key: Key) => void;
}) {
  const active = sort?.key === columnKey;
  const Icon = active ? (sort.direction === 'asc' ? ArrowUp : ArrowDown) : ChevronsUpDown;
  return (
    <th scope="col" aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort(columnKey)} className="inline-flex items-center gap-1.5 rounded text-left hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {label}<Icon className={cn('h-3 w-3 shrink-0', active ? 'text-primary' : 'text-muted-foreground/70')} aria-hidden />
      </button>
    </th>
  );
}

export function DashboardTableSkeleton({
  headers,
  rows = 7,
}: {
  headers: string[];
  rows?: number;
}) {
  return (
    <div className="overflow-x-auto" role="status" aria-label="Loading table">
      <table className="min-w-full text-left" aria-hidden="true">
        <thead><tr>{headers.map((header, index) => <th key={`${header}-${index}`}>{header}</th>)}</tr></thead>
        <tbody>
          {Array.from({ length: rows }, (_, row) => (
            <tr key={row}>
              {headers.map((header, column) => (
                <td key={`${header}-${column}`}>
                  <Skeleton className={cn('h-3.5 max-w-full', column === 0 ? 'w-32' : column === headers.length - 1 ? 'w-8' : 'w-20')} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <span className="sr-only">Loading table</span>
    </div>
  );
}

export function DashboardStatus({ label, tone = 'neutral' }: {
  label: string;
  tone?: 'success' | 'info' | 'warning' | 'danger' | 'neutral';
}) {
  const dots = { success: 'bg-emerald-500', info: 'bg-blue-500', warning: 'bg-amber-500', danger: 'bg-rose-500', neutral: 'bg-slate-400' };
  return <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium text-foreground"><span aria-hidden="true" className={cn('h-2 w-2 rounded-full', dots[tone])} />{label}</span>;
}

export function DashboardLearnerType({ internal }: { internal: boolean }) {
  return (
    <span className="whitespace-nowrap text-sm font-medium text-foreground">
      {internal ? 'Internal' : 'Public'}
    </span>
  );
}

export function getPersonInitials(name: string | null | undefined, email: string) {
  if (name?.trim()) {
    return name
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

export function ModernTableShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-border/80 bg-card shadow-sm',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function ModernTableToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters,
  filterCount = 0,
  onClearFilters,
  sort,
  actions,
  className,
}: {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  filterCount?: number;
  onClearFilters?: () => void;
  sort?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  const hasSearch = onSearchChange !== undefined && searchValue !== undefined;
  const hasMeta = (filterCount > 0 && onClearFilters) || sort || actions;

  return (
    <div className={cn('border-b border-border/70 px-4 py-3', className)}>
      <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {hasSearch ? (
            <Input
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={searchPlaceholder}
              className="h-9 min-w-0 flex-1 basis-44 border-border/80 bg-background text-sm shadow-none sm:max-w-sm"
            />
          ) : null}
          {filters ? (
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{filters}</div>
          ) : null}
        </div>

        {hasMeta ? (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-2">
            {filterCount > 0 && onClearFilters ? (
              <p className="whitespace-nowrap text-xs text-muted-foreground">
                {filterCount} filter{filterCount === 1 ? '' : 's'} applied{' '}
                <button
                  type="button"
                  className="font-medium text-primary hover:underline"
                  onClick={onClearFilters}
                >
                  Clear all
                </button>
              </p>
            ) : null}
            {sort}
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ModernFilterSelect({
  label,
  value,
  onValueChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label={label}
        className={cn(
          'h-9 w-auto min-w-[8.75rem] max-w-[14rem] shrink border-border/80 bg-background px-3 text-sm font-normal shadow-none focus:ring-0 focus:ring-offset-0 focus-visible:border-border/80 focus-visible:ring-0 data-[state=open]:border-border/80 data-[state=open]:ring-0 [&>span]:min-w-0 [&>span]:truncate',
          value !== 'all' && 'border-border bg-muted/30',
          className,
        )}
      >
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function ModernPersonCell({
  name,
  email,
  subtitle,
  profileImage,
  onClick,
}: {
  name: string | null;
  email: string;
  subtitle?: string | null;
  profileImage?: string | null;
  onClick?: () => void;
}) {
  const content = (
    <>
      <Avatar className="h-10 w-10 shrink-0 border border-border/60">
        {profileImage ? <AvatarImage src={profileImage} alt={name ?? email} /> : null}
        <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
          {getPersonInitials(name, email)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate font-semibold text-foreground">{name?.trim() || 'Unnamed user'}</p>
        <p className="truncate text-xs text-muted-foreground">{subtitle ?? email}</p>
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="flex min-w-[12rem] items-center gap-3 text-left transition-colors hover:text-primary"
      >
        {content}
      </button>
    );
  }

  return <div className="flex min-w-[12rem] items-center gap-3">{content}</div>;
}

type StatusTone = 'success' | 'warning' | 'info' | 'danger' | 'neutral';

export function ModernStatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: StatusTone;
  icon?: LucideIcon;
}) {
  return <DashboardStatus label={label} tone={tone} />;
}

export function ModernProgressCell({
  value,
  label,
}: {
  value: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const tone =
    clamped >= 100 ? 'bg-emerald-500' : clamped >= 50 ? 'bg-primary' : 'bg-muted-foreground/40';

  return (
    <div className="min-w-[120px] space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-foreground">{clamped}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full transition-all', tone)} style={{ width: `${clamped}%` }} />
      </div>
      {label ? <p className="text-[11px] text-muted-foreground">{label}</p> : null}
    </div>
  );
}

export function ModernTable({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="min-w-full text-sm">{children}</table>
    </div>
  );
}

export function ModernTableHead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="border-b border-border/70 bg-muted/20 text-left">
      <tr>{children}</tr>
    </thead>
  );
}

export function ModernTableHeaderCell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={cn(
        'px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground',
        className,
      )}
    >
      {children}
    </th>
  );
}

export function ModernTableBody({ children }: { children: React.ReactNode }) {
  return <tbody>{children}</tbody>;
}

export function ModernTableRow({
  children,
  onClick,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <tr
      className={cn(
        'border-b border-border/50 transition-colors last:border-b-0 hover:bg-muted/20',
        onClick && 'cursor-pointer',
        className,
      )}
      onClick={onClick}
    >
      {children}
    </tr>
  );
}

export function ModernTableCell({
  children,
  className,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: (event: React.MouseEvent) => void;
}) {
  return (
    <td className={cn('px-4 py-4 align-middle', className)} onClick={onClick}>
      {children}
    </td>
  );
}

export function ModernTableEmpty({ message }: { message: string }) {
  return (
    <div className="px-6 py-16 text-center text-sm text-muted-foreground">{message}</div>
  );
}

export function ModernFilterTabs<T extends string>({
  value,
  onChange,
  items,
  isLoadingCounts,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  items: Array<{
    value: T;
    label: string;
    count?: number | null;
    activeClassName?: string;
    inactiveClassName?: string;
    badgeClassName?: string;
  }>;
  isLoadingCounts?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        '-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0',
        className,
      )}
    >
      {items.map((item) => {
        const isActive = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
              isActive
                ? item.activeClassName ??
                    'border-primary bg-primary/5 text-foreground shadow-sm'
                : item.inactiveClassName ??
                    'border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-foreground',
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined && item.count !== null ? (
              isLoadingCounts ? (
                <span className="inline-flex h-4 min-w-4 animate-pulse rounded-full bg-muted" />
              ) : (
                <span
                  className={cn(
                    'inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none',
                    isActive
                      ? item.badgeClassName ?? 'bg-primary text-primary-foreground'
                      : item.badgeClassName ?? 'bg-muted text-muted-foreground',
                  )}
                >
                  {item.count}
                </span>
              )
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function ModernTablePagination({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  isLoading,
  className,
  hideWhenSinglePage = true,
}: {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  pageSizeOptions?: number[];
  isLoading?: boolean;
  className?: string;
  /** When true, hides page controls if there is only one page (summary may still show). */
  hideWhenSinglePage?: boolean;
}) {
  const startItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, total);
  const safeTotalPages = Math.max(1, totalPages);
  const showControls = !hideWhenSinglePage || safeTotalPages > 1;
  const pageNumbers = getDashboardPageNumbers(page, safeTotalPages);

  if (total === 0 && !isLoading) {
    return null;
  }

  if (isLoading && showControls) {
    return (
      <div
        className={cn(
          'flex flex-col gap-3 border-t border-border/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
          className,
        )}
      >
        <div className="h-4 w-32 animate-pulse rounded bg-muted" />
        <div className="flex items-center gap-1.5">
          <div className="h-8 w-8 animate-pulse rounded-md bg-muted" />
          <div className="h-8 w-20 animate-pulse rounded-md bg-muted" />
          <div className="h-8 w-8 animate-pulse rounded-md bg-muted" />
          <div className="h-8 w-8 animate-pulse rounded-md bg-muted" />
          <div className="h-8 w-20 animate-pulse rounded-md bg-muted" />
          <div className="h-8 w-8 animate-pulse rounded-md bg-muted" />
        </div>
      </div>
    );
  }

  if (!showControls && !onPageSizeChange) {
    return null;
  }

  const isFirst = page <= 1;
  const isLast = page >= safeTotalPages;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-t border-border/70 px-4 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-xs sm:text-sm">
          <span className="tabular-nums">
            {startItem}–{endItem}
          </span>{' '}
          of <span className="tabular-nums font-medium text-foreground">{total}</span>
        </p>
        <p className="hidden text-xs sm:inline">
          Page{' '}
          <span className="font-medium text-foreground tabular-nums">{page}</span> of{' '}
          <span className="tabular-nums">{safeTotalPages}</span>
        </p>
        {onPageSizeChange ? (
          <div className="flex items-center gap-2 text-xs">
            <span className="whitespace-nowrap">Rows per page</span>
            <Select
              value={String(limit)}
              onValueChange={(value) => {
                onPageSizeChange(Number(value));
                onPageChange(1);
              }}
            >
              <SelectTrigger className="h-8 w-[4.5rem] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>

      {showControls ? (
        <div className="flex flex-wrap items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={isFirst}
            onClick={() => onPageChange(1)}
            aria-label="First page"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1 px-2.5 text-xs"
            disabled={isFirst}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </Button>

          <div className="hidden items-center gap-0.5 sm:flex">
            {pageNumbers.map((pageNumber, index) =>
              pageNumber === 'ellipsis' ? (
                <span key={`ellipsis-${index}`} className="px-1 text-muted-foreground">
                  …
                </span>
              ) : (
                <Button
                  key={pageNumber}
                  type="button"
                  variant={pageNumber === page ? 'default' : 'outline'}
                  size="sm"
                  className="h-8 min-w-8 px-2 text-xs tabular-nums"
                  aria-current={pageNumber === page ? 'page' : undefined}
                  onClick={() => onPageChange(pageNumber)}
                >
                  {pageNumber}
                </Button>
              ),
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1 px-2.5 text-xs"
            disabled={isLast}
            onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={isLast}
            onClick={() => onPageChange(safeTotalPages)}
            aria-label="Last page"
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
