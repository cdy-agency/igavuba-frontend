import type { CalendarItem, CalendarItemSource } from '@/types/event.types';
import type { CalendarEventTypeFilter } from '@/lib/event-type-options';

export type CalendarDaySourceTab = 'all' | 'events' | 'exams' | 'unlocks';

const TAB_SOURCES: Record<Exclude<CalendarDaySourceTab, 'all'>, CalendarItemSource[]> = {
  events: ['EVENT'],
  exams: ['EXAM'],
  unlocks: ['QUIZ', 'CONTENT_UNLOCK'],
};

export const CALENDAR_DAY_SOURCE_TABS: Array<{ value: CalendarDaySourceTab; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'events', label: 'Events' },
  { value: 'exams', label: 'Exams' },
  { value: 'unlocks', label: 'Unlocks' },
];

export function filterCalendarItemsBySourceTab(
  items: CalendarItem[],
  tab: CalendarDaySourceTab,
): CalendarItem[] {
  if (tab === 'all') return items;
  const allowed = new Set(TAB_SOURCES[tab]);
  return items.filter((item) => allowed.has(item.source));
}

export function filterCalendarItemsByEventType(
  items: CalendarItem[],
  eventType: CalendarEventTypeFilter,
): CalendarItem[] {
  if (eventType === 'all') return items;
  return items.filter((item) => item.source !== 'EVENT' || item.eventType === eventType);
}

export function filterCalendarDayAgendaItems(
  items: CalendarItem[],
  tab: CalendarDaySourceTab,
  eventType: CalendarEventTypeFilter,
): CalendarItem[] {
  const bySource = filterCalendarItemsBySourceTab(items, tab);
  if (tab !== 'events') return bySource;
  return filterCalendarItemsByEventType(bySource, eventType);
}

export function countCalendarItemsByTab(items: CalendarItem[], tab: CalendarDaySourceTab): number {
  return filterCalendarItemsBySourceTab(items, tab).length;
}

export function countCalendarEventsByType(
  items: CalendarItem[],
  eventType: CalendarEventTypeFilter,
): number {
  const events = items.filter((item) => item.source === 'EVENT');
  if (eventType === 'all') return events.length;
  return events.filter((item) => item.eventType === eventType).length;
}