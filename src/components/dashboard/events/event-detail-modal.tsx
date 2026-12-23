'use client';

import { format } from 'date-fns';
import { CalendarClock, ExternalLink, MapPin, User, Video } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ModernStatusBadge } from '@/components/dashboard/shared/modern-table';
import { isCalendarItemPast, isEventPast } from '@/lib/calendar-item-utils';
import { cn } from '@/lib/utils';
import type { CalendarItem, EventRecord } from '@/types/event.types';

function InfoTile({
  icon: Icon,
  label,
  children,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('rounded-lg border border-border/80 bg-muted/15 p-3', className)}>
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5 shrink-0" />
        {label}
      </div>
      <div className="mt-2 text-sm font-medium leading-snug text-foreground">{children}</div>
    </div>
  );
}

function formatEventType(value?: string) {
  if (!value) return 'Event';
  return value.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

export function EventDetailModal({
  open,
  onOpenChange,
  event,
  calendarItem,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: EventRecord | null;
  calendarItem?: CalendarItem | null;
}) {
  const title = event?.title ?? calendarItem?.title ?? 'Event details';
  const startAt = event?.startAt ?? calendarItem?.startAt;
  const endAt = event?.endAt ?? calendarItem?.endAt;
  const eventType = event?.eventType ?? calendarItem?.eventType;
  const scopeLabel = event?.scope
    ? event.scope.charAt(0) + event.scope.slice(1).toLowerCase()
    : calendarItem?.source.replaceAll('_', ' ').toLowerCase();
  const expired = event
    ? isEventPast(event)
    : calendarItem
      ? isCalendarItemPast(calendarItem)
      : false;

  const description = event?.description ?? calendarItem?.description;
  const location = event?.location ?? calendarItem?.location;
  const meetingUrl = event?.meetingUrl ?? calendarItem?.meetingUrl;
  const courseTitle = event?.course?.title ?? calendarItem?.courseTitle;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg gap-0 overflow-hidden p-0 sm:rounded-lg">
        <DialogHeader className="space-y-3 border-b border-border/70 bg-muted/20 px-5 py-4 pr-12 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-lg leading-snug">{title}</DialogTitle>
            {expired ? <ModernStatusBadge label="Expired" tone="danger" /> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {eventType ? (
              <span className="rounded-sm bg-primary/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-primary">
                {formatEventType(eventType)}
              </span>
            ) : null}
            {scopeLabel ? (
              <span className="rounded-sm bg-muted px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {scopeLabel}
              </span>
            ) : null}
          </div>
          <DialogDescription className="sr-only">Event details</DialogDescription>
        </DialogHeader>

        <div className="max-h-[min(70vh,32rem)] space-y-4 overflow-y-auto px-5 py-4 custom-scrollbar custom-scrollbar-light">
          {startAt ? <EventDateRange startAt={startAt} endAt={endAt} /> : null}

          {description ? (
            <div className="rounded-lg border border-border/80 bg-background p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Description
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {description}
              </p>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            {location ? (
              <InfoTile icon={MapPin} label="Location">
                {location}
              </InfoTile>
            ) : null}
            {meetingUrl ? (
              <InfoTile icon={Video} label="Meeting">
                <a
                  href={meetingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-primary hover:underline"
                >
                  Join meeting
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </InfoTile>
            ) : null}
            {courseTitle ? (
              <InfoTile icon={CalendarClock} label="Course" className="sm:col-span-2">
                {courseTitle}
              </InfoTile>
            ) : null}
            {event?.institution ? (
              <InfoTile icon={MapPin} label="Institution">
                {event.institution.name}
              </InfoTile>
            ) : null}
            {event?.createdBy ? (
              <InfoTile icon={User} label="Created by">
                {event.createdBy.name ?? event.createdBy.email}
              </InfoTile>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EventDateRange({ startAt, endAt }: { startAt: string; endAt?: string | null }) {
  const start = new Date(startAt);
  const end = endAt ? new Date(endAt) : null;
  return (
    <div className="flex gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
      <EventDateBlock date={start} label="Starts" />
      {end ? (
        <>
          <div className="w-px self-stretch bg-border/80" aria-hidden />
          <EventDateBlock date={end} label="Ends" />
        </>
      ) : null}
    </div>
  );
}

function EventDateBlock({ date, label }: { date: Date; label: string }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-foreground">{format(date, 'EEEE, MMM d, yyyy')}</p>
      <p className="text-sm text-muted-foreground">{format(date, 'h:mm a')}</p>
    </div>
  );
}