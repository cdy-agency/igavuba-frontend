'use client';

import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { CalendarPlus } from 'lucide-react';
import { CalendarDayAgendaListSkeleton } from '@/components/dashboard/calendar/calendar-skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  CalendarSegmentTabs,
  SegmentTabPanel,
} from '@/components/dashboard/calendar/calendar-segment-tabs';
import type { CalendarItem } from '@/types/event.types';
import {
  CALENDAR_DAY_SOURCE_TABS,
  type CalendarDaySourceTab,
  countCalendarEventsByType,
  countCalendarItemsByTab,
  filterCalendarDayAgendaItems,
} from '@/lib/calendar-source-filter';
import {
  CALENDAR_EVENT_TYPE_TABS,
  type CalendarEventTypeFilter,
} from '@/lib/event-type-options';
import {
  CalendarItemList,
  calendarPanelClass,
  calendarPanelHeaderClass,
  calendarPanelSubtitleClass,
  calendarPanelTitleClass,
} from '@/components/dashboard/calendar/calendar-item-row';

export function CalendarDayAgenda({
  selectedDay,
  items,
  isLoading,
  searchQuery,
  onSearchChange,
  canCreate,
  onCreateClick,
  onItemClick,
}: {
  selectedDay: Date;
  items: CalendarItem[];
  isLoading?: boolean;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  canCreate: boolean;
  onCreateClick: () => void;
  onItemClick: (item: CalendarItem) => void;
}) {
  const [sourceTab, setSourceTab] = useState<CalendarDaySourceTab>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<CalendarEventTypeFilter>('all');

  const tabItems = useMemo(
    () =>
      CALENDAR_DAY_SOURCE_TABS.map((tab) => ({
        ...tab,
        count: countCalendarItemsByTab(items, tab.value),
      })),
    [items],
  );

  const eventTypeTabItems = useMemo(
    () =>
      CALENDAR_EVENT_TYPE_TABS.map((tab) => ({
        ...tab,
        count: countCalendarEventsByType(items, tab.value),
      })),
    [items],
  );

  const filtered = useMemo(() => {
    const byTab = filterCalendarDayAgendaItems(items, sourceTab, eventTypeFilter);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return byTab;
    return byTab.filter((item) => item.title.toLowerCase().includes(q));
  }, [items, sourceTab, eventTypeFilter, searchQuery]);

  return (
    <section className={`${calendarPanelClass} flex-1`}>
      <div className={calendarPanelHeaderClass}>
        <div>
          <h2 className={calendarPanelTitleClass}>Today&apos;s schedule</h2>
          <p className={calendarPanelSubtitleClass}>
            {format(selectedDay, 'EEEE, MMM d')} · {filtered.length}{' '}
            {filtered.length === 1 ? 'item' : 'items'}
          </p>
        </div>
        {canCreate ? (
          <Button type="button" size="sm" onClick={onCreateClick}>
            <CalendarPlus className="mr-2 h-4 w-4" />
            Add event
          </Button>
        ) : null}
      </div>

      <div className="border-b border-border/60 px-4 pt-2">
        <CalendarSegmentTabs
          value={sourceTab}
          onChange={(tab) => {
            setSourceTab(tab);
            if (tab !== 'events') setEventTypeFilter('all');
          }}
          items={tabItems}
          indicatorLayoutId="calendar-day-source-tab-underline"
        />
      </div>

      {sourceTab === 'events' ? (
        <div className="border-b border-border/60 bg-muted/20 px-4 pt-2">
          <CalendarSegmentTabs
            value={eventTypeFilter}
            onChange={setEventTypeFilter}
            items={eventTypeTabItems}
            indicatorLayoutId="calendar-day-event-type-tab-underline"
            className="gap-4"
          />
        </div>
      ) : null}

      <div className="border-b border-border/60 px-4 py-2.5">
        <Input
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search this day"
          className="h-9 border-border/80 bg-muted/30 text-sm shadow-none"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar custom-scrollbar-light">
        <SegmentTabPanel
          tabKey={`${sourceTab}-${sourceTab === 'events' ? eventTypeFilter : 'all'}`}
          className="min-h-[12rem]"
        >
          {isLoading ? (
            <CalendarDayAgendaListSkeleton rows={5} />
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
              <p className="text-sm text-muted-foreground">Nothing scheduled for this day.</p>
              {canCreate ? (
                <Button type="button" variant="outline" size="sm" onClick={onCreateClick}>
                  <CalendarPlus className="mr-2 h-4 w-4" />
                  Create event
                </Button>
              ) : null}
            </div>
          ) : (
            <CalendarItemList
              items={filtered}
              variant="day"
              onItemClick={onItemClick}
              emptyMessage="Nothing scheduled for this day."
            />
          )}
        </SegmentTabPanel>
      </div>
    </section>
  );
}