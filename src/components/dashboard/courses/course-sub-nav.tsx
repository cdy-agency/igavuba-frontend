'use client';

import Link from 'next/link';
import { CalendarDays, GraduationCap, Pencil, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

type CourseSubNavTab = 'edit' | 'settings' | 'students' | 'events';

interface CourseSubNavProps {
  slug: string;
  active: CourseSubNavTab;
  className?: string;
}

const TABS: {
  id: CourseSubNavTab;
  label: string;
  href: (slug: string) => string;
  icon: typeof Pencil;
}[] = [
  {
    id: 'edit',
    label: 'Details',
    href: (slug) => `/dashboard/courses/${slug}`,
    icon: Pencil,
  },
  {
    id: 'settings',
    label: 'Settings',
    href: (slug) => `/dashboard/courses/${slug}/settings`,
    icon: GraduationCap,
  },
  {
    id: 'students',
    label: 'Students',
    href: (slug) => `/dashboard/courses/${slug}/students`,
    icon: Users,
  },
  {
    id: 'events',
    label: 'Events',
    href: (slug) => `/dashboard/courses/${slug}/events`,
    icon: CalendarDays,
  },
];

export function CourseSubNav({ slug, active, className }: CourseSubNavProps) {
  return (
    <nav
      className={cn(
        'flex max-w-full items-center gap-5 overflow-x-auto border-b border-border',
        className,
      )}
      aria-label="Course sections"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.id === active;

        return (
          <Link
            key={tab.id}
            href={tab.href(slug)}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 border-b-2 px-1 pb-3 pt-2 text-sm font-medium transition-colors',
              isActive
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
            )}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon className="h-4 w-4" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
