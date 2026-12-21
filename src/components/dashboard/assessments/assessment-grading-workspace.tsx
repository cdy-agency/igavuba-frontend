'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Loader2, Search, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  GradingWorkspaceSidebarFilters,
  defaultGradingWorkspaceListFilters,
  type GradingWorkspaceListFilters,
} from './grading-workspace-sidebar-filters';
import {
  filterGradingWorkspaceRows,
  groupGradingWorkspaceRows,
} from './grading-workspace-list-utils';
import { GradingWorkspaceFilterProvider } from './grading-workspace-filter-context';

export type GradingWorkspaceLearnerRow = {
  id: string;
  name: string;
  email: string;
  submittedAt: string | null;
  scorePercent: number | null;
  passed?: boolean | null;
  statusLabel: string;
  /** Questions or items still needing instructor action. */
  ungradedCount: number;
  needsGrading: boolean;
  isPublished: boolean;
  gradingMode: 'auto' | 'manual' | 'mixed';
};

function learnerInitials(name: string, email: string) {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AssessmentGradingWorkspace({
  title,
  breadcrumbs,
  rows,
  selectedId,
  onSelectId,
  isLoading,
  publishAction,
  detail,
  emptyDetailMessage = 'Select a learner.',
}: {
  title: string;
  breadcrumbs?: ReactNode;
  rows: GradingWorkspaceLearnerRow[];
  selectedId: string | null;
  onSelectId: (id: string) => void;
  isLoading?: boolean;
  publishAction?: ReactNode;
  detail: ReactNode;
  emptyDetailMessage?: string;
}) {
  const [search, setSearch] = useState('');
  const [listFilters, setListFilters] = useState<GradingWorkspaceListFilters>(
    defaultGradingWorkspaceListFilters,
  );

  const filteredRows = useMemo(
    () => filterGradingWorkspaceRows(rows, search, listFilters),
    [listFilters, rows, search],
  );

  const showPublicationGroups = useMemo(
    () =>
      !listFilters.unpublishedOnly &&
      !listFilters.needsGradingOnly &&
      filteredRows.some((row) => !row.isPublished) &&
      filteredRows.some((row) => row.isPublished),
    [filteredRows, listFilters.needsGradingOnly, listFilters.unpublishedOnly],
  );

  const rowGroups = useMemo(() => {
    if (!showPublicationGroups) {
      return [{ key: 'all', label: null as string | null, rows: filteredRows }];
    }
    const { unpublished, published } = groupGradingWorkspaceRows(filteredRows);
    const groups: Array<{ key: string; label: string | null; rows: GradingWorkspaceLearnerRow[] }> =
      [];
    if (unpublished.length > 0) {
      groups.push({
        key: 'unpublished',
        label: `Not yet published (${unpublished.length})`,
        rows: unpublished,
      });
    }
    if (published.length > 0) {
      groups.push({
        key: 'published',
        label: `Published (${published.length})`,
        rows: published,
      });
    }
    return groups;
  }, [filteredRows, showPublicationGroups]);

  const needsGradingTotal = rows.filter((row) => row.needsGrading).length;

  const selectedIndex = filteredRows.findIndex((row) => row.id === selectedId);

  const goRelative = (delta: number) => {
    if (filteredRows.length === 0) return;
    const base = selectedIndex >= 0 ? selectedIndex : 0;
    const next = (base + delta + filteredRows.length) % filteredRows.length;
    onSelectId(filteredRows[next]!.id);
  };

  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col gap-3">
      <div className="rounded-lg border border-border bg-card px-4 py-3 shadow-sm sm:px-5">
        {breadcrumbs ? <div className="mb-2">{breadcrumbs}</div> : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h1 className="truncate text-lg font-bold tracking-tight sm:text-xl">{title}</h1>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-foreground">
              {rows.length}
            </span>
            {needsGradingTotal > 0 ? (
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-amber-900">
                {needsGradingTotal} to grade
              </span>
            ) : null}
          </div>
          {publishAction}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card shadow-sm lg:flex-row">
        <aside className="flex w-full shrink-0 flex-col border-b border-border lg:w-[min(100%,22rem)] lg:border-b-0 lg:border-r">
          <div className="border-b border-border p-3">
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search learners…"
                  className="h-9 pl-8 text-sm shadow-none"
                />
              </div>
              <GradingWorkspaceSidebarFilters filters={listFilters} onChange={setListFilters} />
            </div>
          </div>

          <div className="custom-scrollbar max-h-[320px] flex-1 overflow-y-auto lg:max-h-none">
            {isLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : filteredRows.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-muted-foreground">No matches</p>
            ) : (
              <div>
                {rowGroups.map((group) => (
                  <div key={group.key}>
                    {group.label ? (
                      <p className="border-b bg-muted/30 px-3 py-2 text-xs font-semibold text-muted-foreground">
                        {group.label}
                      </p>
                    ) : null}
                    <ul className="divide-y divide-border">
                      {group.rows.map((row) => (
                        <LearnerRow
                          key={row.id}
                          row={row}
                          isSelected={row.id === selectedId}
                          onSelect={() => onSelectId(row.id)}
                        />
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>

          {filteredRows.length > 0 ? (
            <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground">
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={() => goRelative(-1)}>
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <span className="tabular-nums">
                {selectedIndex >= 0 ? selectedIndex + 1 : '—'} of {filteredRows.length}
              </span>
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={() => goRelative(1)}>
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          ) : null}
        </aside>

        <section className="custom-scrollbar min-h-[280px] flex-1 overflow-y-auto bg-muted/10 p-3 sm:p-4">
          {selectedId ? (
            <GradingWorkspaceFilterProvider filters={listFilters}>
              {detail}
            </GradingWorkspaceFilterProvider>
          ) : (
            <div className="flex min-h-[200px] items-center justify-center rounded-lg border border-dashed bg-card px-4 py-10 text-center text-xs text-muted-foreground">
              {emptyDetailMessage}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function LearnerRow({
  row,
  isSelected,
  onSelect,
}: {
  row: GradingWorkspaceLearnerRow;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const scoreTone =
    row.scorePercent === null
      ? 'text-muted-foreground'
      : row.passed === false
        ? 'text-red-600'
        : 'text-emerald-700';

  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        className={cn(
          'flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/40',
          isSelected && 'bg-primary/5',
        )}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground">
          {learnerInitials(row.name, row.email)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-foreground">
            {row.name || row.email}
          </span>
          <span className="mt-0.5 flex items-center gap-2 text-xs">
            <span className={cn('inline-flex items-center gap-0.5 font-semibold', scoreTone)}>
              <Trophy className="h-3.5 w-3.5" />
              {row.scorePercent !== null ? `${Math.round(row.scorePercent)}%` : '—'}
            </span>
            {row.gradingMode === 'auto' ? (
              <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                Auto
              </span>
            ) : row.gradingMode === 'manual' ? (
              <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-900">
                Manual
              </span>
            ) : null}
            {row.ungradedCount > 0 ? (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                {row.ungradedCount} open
              </span>
            ) : null}
          </span>
        </span>
        <span
          className={cn(
            'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2',
            isSelected ? 'border-primary bg-primary' : 'border-muted-foreground/30',
          )}
          aria-hidden
        >
          {isSelected ? <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" /> : null}
        </span>
      </button>
    </li>
  );
}

export function GradingWorkspaceBreadcrumbs({
  items,
}: {
  items: Array<{ label: string; href?: string }>;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="inline-flex items-center gap-2">
          {index > 0 ? <ChevronRight className="h-4 w-4" /> : null}
          {item.href ? (
            <Link href={item.href} className="hover:text-foreground">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-foreground">{item.label}</span>
          )}
        </span>
      ))}
    </div>
  );
}