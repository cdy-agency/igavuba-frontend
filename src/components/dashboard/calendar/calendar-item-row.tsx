'use client';

import { format, differenceInMinutes } from 'date-fns';
import { ClipboardList, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CalendarItem } from '@/types/event.types';
import { formatEventTypeLabel } from '@/lib/event-type-options';
import { cn } from '@/lib/utils';

export const calendarPanelClass =
  'flex min-h-0 flex-col rounded-lg border border-border/80 bg-card shadow-sm';

export const calendarPanelHeaderClass =
  'flex flex-wrap items-start justify-between gap-3 border-b border-border/60 px-4 py-3';

export const calendarPanelTitleClass = 'text-base font-semibold text-foreground';

export const calendarPanelSubtitleClass = 'mt-0.5 text-sm text-muted-foreground';

function formatDuration(item: CalendarItem) {
  if (!item.endAt) return null;
  const minutes = differenceInMinutes(new Date(item.endAt), new Date(item.startAt));
  if (minutes < 1) return null;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}

function sourceLabel(source: CalendarItem['source']) {
  return source.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

function sourceIconBg(source: CalendarItem['source']) {
  if (source === 'EVENT') return 'bg-primary/15 text-primary';
  if (source === 'ASSIGNMENT') return 'bg-amber-100 text-amber-800';
  if (source === 'EXAM') return 'bg-rose-100 text-rose-800';
  if (source === 'QUIZ') return 'bg-violet-100 text-violet-800';
  return 'bg-sky-100 text-sky-800';
}

function formatKindLabel(item: CalendarItem) {
  if (item.source === 'EVENT') return formatEventTypeLabel(item.eventType);
  if (item.source === 'ASSIGNMENT') return 'Assignment';
  if (item.source === 'EXAM') return 'Exam';
  if (item.source === 'QUIZ') return 'Quiz';
  return 'Unlock';
}

export function CalendarItemTimeColumn({
  item,
  variant,
}: {
  item: CalendarItem;
  variant: 'day' | 'upcoming';
}) {
  const start = new Date(item.startAt);
  return (
    <span className="mt-0.5 flex w-[4.25rem] shrink-0 flex-col text-xs font-medium tabular-nums text-muted-foreground">
      {variant === 'upcoming' ? (
        <span className="text-[11px] font-semibold uppercase text-foreground/80">
          {format(start, 'MMM d')}
        </span>
      ) : null}
      <span>{format(start, 'h:mm a')}</span>
    </span>
  );
}

export function CalendarDayTaskRow({
  item,
  onClick,
}: {
  item: CalendarItem;
  onClick: (item: CalendarItem) => void;
}) {
  const start = new Date(item.startAt);
  const metaParts = [
    item.courseTitle,
    format(start, 'h:mm a'),
    item.scope ? item.scope.toLowerCase() : null,
  ].filter(Boolean);

  return (
    <div className="flex w-full items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40">
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
          sourceIconBg(item.source),
        )}
      >
        <ClipboardList className="h-4 w-4" />
      </span>
      <button
        type="button"
        onClick={() => onClick(item)}
        className="min-w-0 flex-1 text-left"
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-sm font-semibold text-foreground">{item.title}</span>
          <span className="text-xs text-muted-foreground">· {formatKindLabel(item)}</span>
        </span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{metaParts.join(' · ')}</span>
      </button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0 text-muted-foreground"
        onClick={() => onClick(item)}
        aria-label="Open details"
      >
        <MoreHorizontal className="h-4 w-4" />
      </Button>
    </div>
  );
}

export function CalendarItemRow({
  item,
  onClick,
  variant,
}: {
  item: CalendarItem;
  onClick: (item: CalendarItem) => void;
  variant: 'day' | 'upcoming';
}) {
  if (variant === 'day') {
    return <CalendarDayTaskRow item={item} onClick={onClick} />;
  }

  const duration = formatDuration(item);

  return (
    <button
      type="button"
      onClick={() => onClick(item)}
      className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/40"
    >
      <CalendarItemTimeColumn item={item} variant={variant} />
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block text-sm font-medium leading-snug text-foreground">{item.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {item.courseTitle ? <span>{item.courseTitle}</span> : null}
          {duration ? <span>· {duration}</span> : null}
          <span
            className={cn(
              'rounded-sm bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground',
            )}
          >
            {sourceLabel(item.source)}
          </span>
          {item.scope ? (
            <span className="rounded-sm bg-primary-subtle px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">
              {item.scope.toLowerCase()}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );
}

export function CalendarItemList({
  items,
  variant,
  onItemClick,
  emptyMessage,
  isLoading,
}: {
  items: CalendarItem[];
  variant: 'day' | 'upcoming';
  onItemClick: (item: CalendarItem) => void;
  emptyMessage: string;
  isLoading?: boolean;
}) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-14">
        <span className="sr-only">Loading</span>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p className="px-4 py-12 text-center text-sm text-muted-foreground">{emptyMessage}</p>
    );
  }

  return (
    <ul className="divide-y divide-border/60">
      {items.map((item) => (
        <li key={`${variant}-${item.source}-${item.id}`}>
          <CalendarItemRow item={item} variant={variant} onClick={onItemClick} />
        </li>
      ))}
    </ul>
  );
}