'use client';

import { ListFilter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export type GradingWorkspaceSort =
  | 'submitted_desc'
  | 'name_asc'
  | 'ungraded_first'
  | 'score_high'
  | 'score_low';

export type GradingWorkspaceListFilters = {
  needsGradingOnly: boolean;
  unpublishedOnly: boolean;
  autoGraded: boolean;
  manualGraded: boolean;
  sort: GradingWorkspaceSort;
};

export const defaultGradingWorkspaceListFilters: GradingWorkspaceListFilters = {
  needsGradingOnly: false,
  unpublishedOnly: false,
  autoGraded: false,
  manualGraded: false,
  sort: 'submitted_desc',
};

export function countActiveGradingFilters(filters: GradingWorkspaceListFilters) {
  let count = 0;
  if (filters.needsGradingOnly) count += 1;
  if (filters.unpublishedOnly) count += 1;
  if (filters.autoGraded) count += 1;
  if (filters.manualGraded) count += 1;
  if (filters.sort !== 'submitted_desc') count += 1;
  return count;
}

const SORT_OPTIONS: Array<{ value: GradingWorkspaceSort; label: string }> = [
  { value: 'submitted_desc', label: 'Latest submitted' },
  { value: 'name_asc', label: 'Alphabetically' },
  { value: 'ungraded_first', label: 'Ungraded first' },
  { value: 'score_high', label: 'Highest score' },
  { value: 'score_low', label: 'Lowest score' },
];

export function GradingWorkspaceSidebarFilters({
  filters,
  onChange,
}: {
  filters: GradingWorkspaceListFilters;
  onChange: (next: GradingWorkspaceListFilters) => void;
}) {
  const activeCount = countActiveGradingFilters(filters);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn(
            'relative h-9 w-9 shrink-0 shadow-none',
            activeCount > 0 && 'border-primary/40 bg-primary/5',
          )}
          aria-label="Filter learners"
        >
          <ListFilter className="h-4 w-4" />
          {activeCount > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
              {activeCount}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <div className="border-b px-3 py-2.5">
          <p className="text-sm font-semibold text-foreground">Filter by</p>
        </div>
        <div className="space-y-4 px-3 py-3">
          <div className="space-y-2.5">
            <FilterCheck
              id="gw-needs-grading"
              label="Needs grading"
              checked={filters.needsGradingOnly}
              onCheckedChange={(checked) =>
                onChange({ ...filters, needsGradingOnly: checked === true })
              }
            />
            <FilterCheck
              id="gw-unpublished"
              label="Not published"
              checked={filters.unpublishedOnly}
              onCheckedChange={(checked) =>
                onChange({ ...filters, unpublishedOnly: checked === true })
              }
            />
            <FilterCheck
              id="gw-auto"
              label="Auto graded"
              checked={filters.autoGraded}
              onCheckedChange={(checked) =>
                onChange({ ...filters, autoGraded: checked === true })
              }
            />
            <FilterCheck
              id="gw-manual"
              label="Manual graded"
              checked={filters.manualGraded}
              onCheckedChange={(checked) =>
                onChange({ ...filters, manualGraded: checked === true })
              }
            />
          </div>
          <div className="border-t pt-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Sort
            </p>
            <div className="space-y-2">
              {SORT_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-2 text-sm text-foreground"
                >
                  <input
                    type="radio"
                    name="grading-workspace-sort"
                    className="h-3.5 w-3.5 accent-primary"
                    checked={filters.sort === option.value}
                    onChange={() => onChange({ ...filters, sort: option.value })}
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </div>
          {activeCount > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-full text-xs"
              onClick={() => onChange(defaultGradingWorkspaceListFilters)}
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function FilterCheck({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean | 'indeterminate') => void;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <Checkbox id={id} checked={checked} onCheckedChange={onCheckedChange} />
      <Label htmlFor={id} className="cursor-pointer text-sm font-normal">
        {label}
      </Label>
    </div>
  );
}