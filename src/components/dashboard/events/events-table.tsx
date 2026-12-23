'use client';

import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { CalendarPlus, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import {
  CalendarSegmentTabs,
  SegmentTabPanel,
} from '@/components/dashboard/calendar/calendar-segment-tabs';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  DashboardTableSkeleton,
  DashboardTableSurface,
  ModernFilterSelect,
  ModernStatusBadge,
  ModernTable,
  ModernTableBody,
  ModernTableCell,
  ModernTableEmpty,
  ModernTableRow,
  ModernTableToolbar,
} from '@/components/dashboard/shared/modern-table';
import { EventDetailModal } from '@/components/dashboard/events/event-detail-modal';
import { EventFormModal } from '@/components/dashboard/events/event-form-modal';
import { useDeleteEvent, useEventsList } from '@/hooks/use-events';
import { useDashboard } from '@/contexts/dashboard-context';
import type { EventRecord, EventScope, EventType } from '@/types/event.types';
import { UserRole } from '@/types/enum';
import {
  dashboardActionGroupClass,
  getDashboardLabeledActionButtonClass,
} from '@/lib/dashboard-action-button';
import { isEventPast } from '@/lib/calendar-item-utils';
import { EVENT_TYPE_OPTIONS, formatEventTypeLabel } from '@/lib/event-type-options';
import { cn } from '@/lib/utils';

const TYPE_OPTIONS = [{ value: 'all', label: 'All types' }, ...EVENT_TYPE_OPTIONS];

const SCOPE_TABS = [
  { value: 'all', label: 'All' },
  { value: 'COURSE', label: 'Course' },
  { value: 'INSTITUTION', label: 'Institution' },
  { value: 'PERSONAL', label: 'Personal' },
] as const;

const EVENT_TABLE_HEADERS = ['Event', 'Type', 'Scope', 'When', 'Actions'];

export function EventsTable({
  courseId,
  defaultScope,
}: {
  courseId?: string;
  defaultScope?: EventScope;
}) {
  const { role } = useDashboard();
  const canManage =
    role === UserRole.INSTITUTION_ADMIN ||
    role === UserRole.LECTURER ||
    role === UserRole.SUPER_ADMIN;

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState(defaultScope ?? 'all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editEvent, setEditEvent] = useState<EventRecord | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventRecord | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchQuery(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const queryParams = useMemo(
    () => ({
      searchq: searchQuery || undefined,
      scope: scopeFilter === 'all' ? undefined : (scopeFilter as EventScope),
      eventType: typeFilter === 'all' ? undefined : (typeFilter as EventType),
      courseId,
      limit: 50,
    }),
    [searchQuery, scopeFilter, typeFilter, courseId],
  );

  const { data: eventsData, isLoading, isFetching } = useEventsList(queryParams);
  const events: EventRecord[] = eventsData ?? [];
  const deleteEvent = useDeleteEvent();

  const filterCount =
    (!courseId && scopeFilter !== 'all' ? 1 : 0) + (typeFilter !== 'all' ? 1 : 0);

  const isTableLoading = isLoading || (isFetching && events.length === 0);

  const clearFilters = () => {
    setScopeFilter(defaultScope ?? 'all');
    setTypeFilter('all');
  };

  return (
    <>
      <div className="space-y-3">
        {!courseId ? (
          <div className="rounded-xl border border-border/80 bg-card px-4 pt-3 shadow-sm">
            <CalendarSegmentTabs
              value={scopeFilter}
              onChange={setScopeFilter}
              items={SCOPE_TABS.map((tab) => ({ ...tab }))}
              indicatorLayoutId="events-scope-tab-underline"
            />
          </div>
        ) : null}

        <ModernTableToolbar
          className="rounded-xl border border-border/80 bg-card px-4 py-3 shadow-sm"
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Search events..."
          filterCount={filterCount}
          onClearFilters={clearFilters}
          filters={
            <ModernFilterSelect
              label="Type"
              value={typeFilter}
              onValueChange={setTypeFilter}
              options={TYPE_OPTIONS}
            />
          }
          actions={
            canManage ? (
              <div className={dashboardActionGroupClass}>
                <Button
                  type="button"
                  size="sm"
                  className={getDashboardLabeledActionButtonClass()}
                  onClick={() => setCreateOpen(true)}
                >
                  <CalendarPlus className="mr-1.5 h-3.5 w-3.5" />
                  Create Event
                </Button>
              </div>
            ) : null
          }
        />

        <DashboardTableSurface className="rounded-xl border border-border/80 bg-card shadow-sm">
          <SegmentTabPanel tabKey={`${scopeFilter}-${typeFilter}`}>
            {isTableLoading ? (
              <DashboardTableSkeleton headers={EVENT_TABLE_HEADERS} rows={7} />
            ) : events.length === 0 ? (
              <ModernTableEmpty message="No events found for the selected filters." />
            ) : (
              <ModernTable>
                <thead className="text-left">
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">Type</th>
                    <th scope="col">Scope</th>
                    <th scope="col">When</th>
                    <th scope="col" className="text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <ModernTableBody>
                  {events.map((row) => {
                    const expired = isEventPast(row);

                    return (
                      <ModernTableRow key={row.id} className={cn(expired && 'bg-destructive/5')}>
                        <ModernTableCell>
                          <button
                            type="button"
                            className="text-left"
                            onClick={() => setSelectedEvent(row)}
                          >
                            <p
                              className={cn(
                                'font-medium text-foreground',
                                expired && 'text-destructive',
                              )}
                            >
                              {row.title}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {row.course?.title ?? row.institution?.name ?? 'Personal event'}
                            </p>
                          </button>
                        </ModernTableCell>
                        <ModernTableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <ModernStatusBadge
                              label={formatEventTypeLabel(row.eventType)}
                              tone="info"
                            />
                            {expired ? <ModernStatusBadge label="Expired" tone="danger" /> : null}
                          </div>
                        </ModernTableCell>
                        <ModernTableCell className="capitalize text-muted-foreground">
                          {row.scope.toLowerCase()}
                        </ModernTableCell>
                        <ModernTableCell className="whitespace-nowrap text-muted-foreground">
                          {format(new Date(row.startAt), 'MMM d, yyyy · h:mm a')}
                        </ModernTableCell>
                        <ModernTableCell className="text-right">
                          {canManage ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button type="button" variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontal className="h-4 w-4" />
                                  <span className="sr-only">Open menu</span>
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => setSelectedEvent(row)}>
                                  View details
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setEditEvent(row)}>
                                  <Pencil className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={() => void deleteEvent.mutateAsync(row.id)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedEvent(row)}
                            >
                              View
                            </Button>
                          )}
                        </ModernTableCell>
                      </ModernTableRow>
                    );
                  })}
                </ModernTableBody>
              </ModernTable>
            )}
          </SegmentTabPanel>
        </DashboardTableSurface>
      </div>

      <EventFormModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultScope={courseId ? 'COURSE' : defaultScope}
        defaultCourseId={courseId}
      />
      <EventFormModal
        open={Boolean(editEvent)}
        onOpenChange={(open) => !open && setEditEvent(null)}
        event={editEvent}
      />
      <EventDetailModal
        open={Boolean(selectedEvent)}
        onOpenChange={(open) => !open && setSelectedEvent(null)}
        event={selectedEvent}
      />
    </>
  );
}