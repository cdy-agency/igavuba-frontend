'use client';

import { CourseThumbnail } from '@/components/dashboard/courses/course-thumbnail';
import { CalendarCourseRailSkeleton } from '@/components/dashboard/calendar/calendar-skeletons';
import { cn } from '@/lib/utils';

export type CalendarCourseOption = {
  id: string;
  title: string;
  slug: string;
  thumbnail: string | null;
  subtitle?: string;
};

/** Fixed size so “All courses” and course cards align in the rail. */
const COURSE_CARD_SIZE_CLASS = 'h-[10rem] w-[11.5rem] shrink-0';

export function CalendarCourseRail({
  courses,
  selectedCourseId,
  onSelectCourse,
  isLoading,
  title = 'My courses',
}: {
  courses: CalendarCourseOption[];
  selectedCourseId: string | null;
  onSelectCourse: (courseId: string | null) => void;
  isLoading?: boolean;
  title?: string;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {isLoading ? (
        <CalendarCourseRailSkeleton count={3} />
      ) : courses.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border/80 bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
          No courses to show yet.
        </p>
      ) : (
        <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 custom-scrollbar custom-scrollbar-light">
          <CourseChip
            label="All courses"
            active={selectedCourseId === null}
            onClick={() => onSelectCourse(null)}
          />
          {courses.map((course) => (
            <button
              key={course.id}
              type="button"
              onClick={() => onSelectCourse(course.id)}
              className={cn(
                'flex flex-col overflow-hidden rounded-lg border text-left shadow-sm transition-all',
                COURSE_CARD_SIZE_CLASS,
                selectedCourseId === course.id
                  ? 'border-primary bg-primary-subtle/50 ring-2 ring-primary/20'
                  : 'border-border/70 bg-card hover:border-primary/30 hover:shadow-md',
              )}
            >
              <div className="p-3 pb-2">
                <CourseThumbnail
                  thumbnail={course.thumbnail}
                  title={course.title}
                  size="card"
                  className="h-16 w-full rounded-md"
                />
              </div>
              <div className="flex min-h-0 flex-1 flex-col justify-center space-y-0.5 px-3 pb-3 pt-0.5">
                <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                  {course.title}
                </p>
                <p className="line-clamp-1 text-xs text-muted-foreground">
                  {course.subtitle ?? '\u00A0'}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function CourseChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border px-3 text-center text-sm font-medium transition-colors',
        COURSE_CARD_SIZE_CLASS,
        active
          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
          : 'border-border/70 bg-muted/30 text-muted-foreground hover:bg-muted/50',
      )}
    >
      {label}
    </button>
  );
}