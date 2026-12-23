'use client';

import { useMemo, useRef, useState } from 'react';
import {
  endOfMonth,
  format,
  isSameDay,
  startOfMonth,
  startOfToday,
} from 'date-fns';
import { RoleGuard } from '@/guards/role-guard';
import { EventDetailModal } from '@/components/dashboard/events/event-detail-modal';
import { EventFormModal } from '@/components/dashboard/events/event-form-modal';
import {
  CalendarCourseRail,
  type CalendarCourseOption,
} from '@/components/dashboard/calendar/calendar-course-rail';
import { CalendarDayAgenda } from '@/components/dashboard/calendar/calendar-day-agenda';
import { CalendarSchedulePanel } from '@/components/dashboard/calendar/calendar-schedule-panel';
import { CalendarUpcomingModal } from '@/components/dashboard/calendar/calendar-upcoming-modal';
import { useCalendar, useUpcomingCalendar } from '@/hooks/use-calendar';
import { useCoursesList } from '@/hooks/use-courses';
import { useMyEnrollments } from '@/hooks/use-enrollment';
import { useDashboard } from '@/contexts/dashboard-context';
import type { CalendarItem } from '@/types/event.types';
import { UserRole } from '@/types/enum';
import { CourseLifecycleStatus } from '@/types/course-status';
import type { Course } from '@/types/course';
import type { MyEnrollmentItem } from '@/types/enrollment';
import { getDefaultEventSlot } from '@/lib/calendar-defaults';

const CALENDAR_ROLES = Object.values(UserRole);

const CREATOR_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.INSTITUTION_ADMIN,
  UserRole.LECTURER,
]);

export function CalendarPage() {
  const { role } = useDashboard();
  const isLearner = role === UserRole.LEARNER;
  const canCreate = role !== null && CREATOR_ROLES.has(role);

  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(startOfToday());
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<CalendarItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createSlot, setCreateSlot] = useState<{ startAt: string; endAt: string } | null>(null);
  const [upcomingModalOpen, setUpcomingModalOpen] = useState(false);

  const lastDayTapRef = useRef<{ key: string; at: number } | null>(null);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);

  const { data: enrollments, isLoading: enrollmentsLoading } = useMyEnrollments(isLearner);
  const { data: coursesData, isLoading: coursesLoading } = useCoursesList(
    { page: 1, limit: 50, status: CourseLifecycleStatus.PUBLISHED },
    !isLearner,
  );

  const courses: CalendarCourseOption[] = useMemo(() => {
    if (isLearner) {
      return (enrollments ?? [])
        .filter((entry: MyEnrollmentItem) => entry.status === 'ACTIVE')
        .map((entry: MyEnrollmentItem) => ({
          id: entry.course.id,
          title: entry.course.title,
          slug: entry.course.slug,
          thumbnail: entry.course.thumbnail,
          subtitle: `${Math.round(entry.progress)}% complete`,
        }));
    }

    return (coursesData?.data ?? []).map((course: Course) => ({
      id: course.id,
      title: course.title,
      slug: course.slug,
      thumbnail: course.thumbnail,
      subtitle: course.level ? String(course.level).toLowerCase() : undefined,
    }));
  }, [isLearner, enrollments, coursesData]);

  const coursesLoadingState = isLearner ? enrollmentsLoading : coursesLoading;

  const calendarQuery = useMemo(
    () => ({
      startDate: monthStart.toISOString(),
      endDate: monthEnd.toISOString(),
      courseId: selectedCourseId ?? undefined,
    }),
    [monthStart, monthEnd, selectedCourseId],
  );

  const { data: monthItemsData, isLoading: monthLoading } = useCalendar(calendarQuery, true);
  const monthItems: CalendarItem[] = monthItemsData ?? [];

  const { data: upcomingItemsData, isLoading: upcomingLoading } = useUpcomingCalendar(
    50,
    selectedCourseId ?? undefined,
    true,
  );
  const upcomingItems: CalendarItem[] = upcomingItemsData ?? [];

  const selectedDayItems = monthItems.filter((item) =>
    isSameDay(new Date(item.startAt), selectedDay),
  );

  const itemsByDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of monthItems) {
      const key = format(new Date(item.startAt), 'yyyy-MM-dd');
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return map;
  }, [monthItems]);

  const openCreate = () => {
    setCreateSlot(getDefaultEventSlot(selectedDay));
    setCreateOpen(true);
  };

  const handleSelectDay = (day: Date) => {
    const key = format(day, 'yyyy-MM-dd');
    const now = Date.now();

    if (
      canCreate &&
      lastDayTapRef.current?.key === key &&
      isSameDay(day, selectedDay) &&
      now - lastDayTapRef.current.at < 500
    ) {
      setCreateSlot(getDefaultEventSlot(day));
      setCreateOpen(true);
      lastDayTapRef.current = null;
      return;
    }

    lastDayTapRef.current = { key, at: now };
    setSelectedDay(day);
    if (day.getMonth() !== currentMonth.getMonth() || day.getFullYear() !== currentMonth.getFullYear()) {
      setCurrentMonth(startOfMonth(day));
    }
  };

  const courseTitle = isLearner ? 'My classes' : 'My courses';

  return (
    <RoleGuard allowedRoles={CALENDAR_ROLES}>
      <div className="calendar-page">
          <div className="calendar-body">
            <div className="calendar-main flex min-h-0 flex-1 flex-col gap-4 lg:gap-5">
              <CalendarCourseRail
                title={courseTitle}
                courses={courses}
                selectedCourseId={selectedCourseId}
                onSelectCourse={setSelectedCourseId}
                isLoading={coursesLoadingState}
              />
              <CalendarDayAgenda
                selectedDay={selectedDay}
                items={selectedDayItems}
                isLoading={monthLoading}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                canCreate={canCreate}
                onCreateClick={openCreate}
                onItemClick={setSelectedItem}
              />
            </div>

            <CalendarSchedulePanel
              currentMonth={currentMonth}
              selectedDay={selectedDay}
              itemsByDay={itemsByDay}
              upcomingItems={upcomingItems}
              upcomingLoading={upcomingLoading}
              monthLoading={monthLoading}
              canCreate={canCreate}
              onSelectDay={handleSelectDay}
              onMonthChange={setCurrentMonth}
              onItemClick={setSelectedItem}
              onViewAllUpcoming={() => setUpcomingModalOpen(true)}
            />
          </div>

        <EventFormModal
          open={createOpen}
          onOpenChange={(open) => {
            setCreateOpen(open);
            if (!open) setCreateSlot(null);
          }}
          defaultScope={selectedCourseId ? 'COURSE' : undefined}
          defaultCourseId={selectedCourseId ?? undefined}
          defaultStartAt={createSlot?.startAt}
          defaultEndAt={createSlot?.endAt}
        />
        <EventDetailModal
          open={Boolean(selectedItem)}
          onOpenChange={(open) => !open && setSelectedItem(null)}
          calendarItem={selectedItem}
        />
        <CalendarUpcomingModal
          open={upcomingModalOpen}
          onOpenChange={setUpcomingModalOpen}
          items={upcomingItems}
          onItemClick={(item) => {
            setUpcomingModalOpen(false);
            setSelectedItem(item);
          }}
        />
      </div>
    </RoleGuard>
  );
}