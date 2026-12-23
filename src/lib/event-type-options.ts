import type { EventType } from '@/types/event.types';

export const EVENT_TYPE_OPTIONS: Array<{ value: EventType; label: string }> = [
  { value: 'LECTURE', label: 'Lecture' },
  { value: 'REVISION', label: 'Revision' },
  { value: 'WORKSHOP', label: 'Workshop' },
  { value: 'MEETING', label: 'Meeting' },
  { value: 'PRESENTATION', label: 'Presentation' },
  { value: 'PRACTICAL', label: 'Practical' },
  { value: 'ORIENTATION', label: 'Orientation' },
  { value: 'OTHER', label: 'Other' },
];

export type CalendarEventTypeFilter = 'all' | EventType;

export const CALENDAR_EVENT_TYPE_TABS: Array<{ value: CalendarEventTypeFilter; label: string }> = [
  { value: 'all', label: 'All types' },
  ...EVENT_TYPE_OPTIONS,
];

export function formatEventTypeLabel(value?: string | null) {
  if (!value) return 'Event';
  const match = EVENT_TYPE_OPTIONS.find((option) => option.value === value);
  return match?.label ?? value.replaceAll('_', ' ').replace(/^\w/, (c) => c.toUpperCase());
}