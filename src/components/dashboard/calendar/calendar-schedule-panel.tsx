'use client';

import { Calendar } from '@/components/ui/calendar';
import { Skeleton } from '@/components/ui/skeleton';
import { CalendarUpcomingTimeline } from '@/components/dashboard/calendar/calendar-upcoming-timeline';
import {
  CalendarMiniMonthSkeleton,
  CalendarUpcomingListSkeleton,
} from '@/components/dashboard/calendar/calendar-skeletons';
import {
  calendarPanelClass,
  calendarPanelHeaderClass,
  calendarPanelTitleClass,
} from '@/components/dashboard/calendar/calendar-item-row';
import { filterUpcomingCalendarItems } from '@/lib/calendar-item-utils';
import { cn } from '@/lib/utils';
import type { CalendarItem } from '@/types/event.types';

function parseDayKey(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function CalendarSchedulePanel({
  currentMonth,
  selectedDay,
  itemsByDay,
  upcomingItems,
  upcomingLoading,
  monthLoading,
  canCreate,
  onSelectDay,
  onMonthChange,
  onItemClick,
  onViewAllUpcoming,
}: {
  currentMonth: Date;
  selectedDay: Date;
  itemsByDay: Map<string, CalendarItem[]>;
  upcomingItems: CalendarItem[];
  upcomingLoading?: boolean;
  monthLoading?: boolean;
  canCreate: boolean;
  onSelectDay: (day: Date) => void;
  onMonthChange: (month: Date) => void;
  onItemClick: (item: CalendarItem) => void;
  onViewAllUpcoming?: () => void;
}) {
  const daysWithItems = Array.from(itemsByDay.entries())
    .filter(([, list]) => list.length > 0)
    .map(([key]) => parseDayKey(key));

  const upcomingCount = filterUpcomingCalendarItems(upcomingItems).length;

  return (
    <aside className="flex w-full flex-col gap-4 lg:w-[19rem] lg:shrink-0">
      <div className={`${calendarPanelClass} p-3`}>
        {monthLoading ? (
          <CalendarMiniMonthSkeleton />
        ) : (
        <Calendar
          mode="single"
          selected={selectedDay}
          month={currentMonth}
          onMonthChange={onMonthChange}
          onSelect={(day) => {
            if (!day) return;
            onSelectDay(day);
          }}
          modifiers={{ hasItems: daysWithItems }}
          modifiersClassNames={{
            hasItems: cn(
              'relative font-semibold text-primary',
              'bg-primary/12 ring-1 ring-inset ring-primary/40',
              'after:absolute after:bottom-0 after:left-1/2 after:h-1.5 after:w-1.5 after:-translate-x-1/2 after:rounded-sm after:bg-primary',
            ),
          }}
          className="calendar-mini-picker mx-auto w-full p-0"
          classNames={{
            months: 'w-full',
            month: 'w-full space-y-2',
            caption: 'relative flex items-center justify-center pb-1',
            caption_label: 'text-sm font-semibold text-foreground',
            nav_button: cn(
              'inline-flex h-7 w-7 items-center justify-center rounded-md border border-border/80 bg-muted/50 text-foreground hover:bg-muted',
            ),
            nav_button_previous: 'absolute left-0',
            nav_button_next: 'absolute right-0',
            head_row: 'flex w-full',
            head_cell: 'flex-1 text-center text-[11px] font-medium uppercase text-muted-foreground',
            row: 'mt-0.5 flex w-full',
            cell: 'flex-1 p-0 text-center',
            day: cn(
              'mx-auto flex h-8 w-8 items-center justify-center rounded-md p-0 text-xs font-medium text-foreground hover:bg-muted',
            ),
            day_selected:
              'bg-primary font-semibold text-primary-foreground ring-2 ring-primary ring-offset-1 ring-offset-card hover:bg-primary hover:text-primary-foreground',
            day_today: 'bg-muted font-semibold text-foreground',
            day_outside: 'text-muted-foreground/45',
          }}
        />
        )}
        {!monthLoading && canCreate ? (
          <p className="mt-2.5 text-center text-[11px] leading-relaxed text-muted-foreground">
            Pick a date for the day list, or double-tap a date to create an event.
          </p>
        ) : null}
      </div>

      <section className={`${calendarPanelClass} flex-1`}>
        <div className={calendarPanelHeaderClass}>
          <div className="flex items-center gap-2">
            <h2 className={calendarPanelTitleClass}>Upcoming</h2>
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />
          </div>
          {upcomingLoading ? (
            <Skeleton className="h-3 w-14" />
          ) : (
            <span className="text-xs font-medium text-muted-foreground">
              {upcomingCount} {upcomingCount === 1 ? 'item' : 'items'}
            </span>
          )}
        </div>
        <div className="max-h-80 overflow-y-auto custom-scrollbar custom-scrollbar-light">
          {upcomingLoading ? (
            <CalendarUpcomingListSkeleton rows={4} />
          ) : (
            <CalendarUpcomingTimeline
              items={upcomingItems}
              limit={5}
              onItemClick={onItemClick}
              onViewAll={onViewAllUpcoming}
              compact
            />
          )}
        </div>
      </section>
    </aside>
  );
}