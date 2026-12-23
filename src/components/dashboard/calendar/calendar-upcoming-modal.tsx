'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { CalendarUpcomingTimeline } from '@/components/dashboard/calendar/calendar-upcoming-timeline';
import type { CalendarItem } from '@/types/event.types';

export function CalendarUpcomingModal({
  open,
  onOpenChange,
  items,
  onItemClick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CalendarItem[];
  onItemClick: (item: CalendarItem) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg gap-0 overflow-hidden p-0 sm:rounded-lg">
        <DialogHeader className="border-b border-border/70 px-5 py-4 pr-12 text-left">
          <DialogTitle className="text-lg">Upcoming</DialogTitle>
          <DialogDescription className="text-sm">
            Everything scheduled on your calendar
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[min(70vh,32rem)] overflow-y-auto custom-scrollbar custom-scrollbar-light">
          <CalendarUpcomingTimeline items={items} onItemClick={onItemClick} />
        </div>
      </DialogContent>
    </Dialog>
  );
}