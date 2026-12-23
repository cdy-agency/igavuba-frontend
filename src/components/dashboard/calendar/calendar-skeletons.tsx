'use client';

import { Skeleton } from '@/components/ui/skeleton';

export function CalendarDayAgendaListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <ul className="divide-y divide-border/60" role="status" aria-label="Loading schedule">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} className="flex items-center gap-3 px-4 py-3.5">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-[min(100%,14rem)]" />
            <Skeleton className="h-3 w-[min(100%,11rem)]" />
          </div>
          <Skeleton className="h-8 w-8 shrink-0 rounded-md" />
        </li>
      ))}
      <span className="sr-only">Loading schedule</span>
    </ul>
  );
}

export function CalendarMiniMonthSkeleton() {
  return (
    <div className="space-y-3 px-1 py-1" role="status" aria-label="Loading calendar">
      <div className="flex items-center justify-between px-1">
        <Skeleton className="h-7 w-7 rounded-md" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-7 w-7 rounded-md" />
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, index) => (
          <Skeleton key={`head-${index}`} className="mx-auto h-3 w-6" />
        ))}
      </div>
      {Array.from({ length: 5 }, (_, row) => (
        <div key={row} className="grid grid-cols-7 gap-1">
          {Array.from({ length: 7 }, (_, cell) => (
            <Skeleton key={cell} className="mx-auto h-8 w-8 rounded-md" />
          ))}
        </div>
      ))}
      <span className="sr-only">Loading calendar</span>
    </div>
  );
}

export function CalendarUpcomingListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-0 px-4 py-3" role="status" aria-label="Loading upcoming">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex gap-3 pb-5 last:pb-0">
          <Skeleton className="mt-1.5 h-4 w-4 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-[min(100%,12rem)]" />
            <Skeleton className="h-3 w-full max-w-[15rem]" />
          </div>
          <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
          <div className="w-[4.5rem] shrink-0 space-y-1.5">
            <Skeleton className="ml-auto h-3 w-14" />
            <Skeleton className="ml-auto h-3 w-12" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading upcoming</span>
    </div>
  );
}

export function CalendarCourseRailSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="flex gap-3 overflow-hidden" role="status" aria-label="Loading courses">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-[10rem] w-[11.5rem] shrink-0 rounded-lg" />
      ))}
      <span className="sr-only">Loading courses</span>
    </div>
  );
}