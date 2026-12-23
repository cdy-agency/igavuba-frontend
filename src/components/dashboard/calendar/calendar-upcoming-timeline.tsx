'use client';

import { format, differenceInMinutes } from 'date-fns';
import { ChevronRight, ClipboardList } from 'lucide-react';
import { filterUpcomingCalendarItems } from '@/lib/calendar-item-utils';
import { cn } from '@/lib/utils';
import type { CalendarItem } from '@/types/event.types';

function formatDurationLabel(item: CalendarItem) {
  if (!item.endAt) return null;
  const minutes = differenceInMinutes(new Date(item.endAt), new Date(item.startAt));
  if (minutes < 1) return null;
  if (minutes < 60) return `${minutes} Minutes`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (remainder === 0) return hours === 1 ? '1 Hour' : `${hours} Hours`;
  return `${hours}h ${remainder}m`;
}

function formatDateLabel(item: CalendarItem) {
  const start = new Date(item.startAt);
  const end = item.endAt ? new Date(item.endAt) : null;
  if (end && format(start, 'yyyy-MM-dd') !== format(end, 'yyyy-MM-dd')) {
    return `${format(start, 'd')} – ${format(end, 'd MMM')}`;
  }
  return format(start, 'd MMM');
}

function sourceIconClass(source: CalendarItem['source']) {
  if (source === 'EVENT') return 'calendar-upcoming-icon--event';
  if (source === 'ASSIGNMENT') return 'calendar-upcoming-icon--task';
  if (source === 'EXAM') return 'calendar-upcoming-icon--exam';
  if (source === 'QUIZ') return 'calendar-upcoming-icon--quiz';
  return 'calendar-upcoming-icon--unlock';
}

export function CalendarUpcomingTimeline({
  items,
  limit,
  onItemClick,
  onViewAll,
  compact,
}: {
  items: CalendarItem[];
  limit?: number;
  onItemClick: (item: CalendarItem) => void;
  onViewAll?: () => void;
  compact?: boolean;
}) {
  const upcoming = filterUpcomingCalendarItems(items);
  const visible = limit ? upcoming.slice(0, limit) : upcoming;

  if (visible.length === 0) {
    return <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nothing upcoming.</p>;
  }

  return (
    <div className={cn('px-4 py-3', compact ? 'pb-2' : 'pb-4')}>
      <ul className="calendar-upcoming-list">
        {visible.map((item, index) => {
          const isFirst = index === 0;
          const duration = formatDurationLabel(item);
          const subtitle =
            item.description?.trim() ||
            item.courseTitle ||
            item.source.replaceAll('_', ' ').toLowerCase();

          return (
            <li key={`upcoming-${item.source}-${item.id}`} className="calendar-upcoming-list__item">
              <span
                className={cn(
                  'calendar-upcoming-list__node',
                  isFirst ? 'calendar-upcoming-list__node--active' : 'calendar-upcoming-list__node--next',
                )}
                aria-hidden
              />
              <button
                type="button"
                onClick={() => onItemClick(item)}
                className="flex min-w-0 flex-1 items-start gap-3 text-left transition-opacity hover:opacity-90"
              >
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="block text-sm font-semibold text-foreground">{item.title}</span>
                  <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {subtitle}
                  </span>
                </span>
                <span className={cn('calendar-upcoming-icon', sourceIconClass(item.source))}>
                  <ClipboardList className="h-4 w-4" />
                </span>
                <span className="w-[4.75rem] shrink-0 text-right">
                  <span className="calendar-upcoming-date block text-xs font-semibold">
                    {formatDateLabel(item)}
                  </span>
                  {duration ? (
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">{duration}</span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {onViewAll && upcoming.length > 0 ? (
        <button
          type="button"
          onClick={onViewAll}
          className="mt-3 flex w-full items-center justify-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          View all upcoming
          <ChevronRight className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}