'use client';

import type { CSSProperties, ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { DashboardProvider } from '@/contexts/dashboard-context';
import { AppSidebar } from '@/components/dashboard/sidebar/app-sidebar';
import { DashboardTopbar } from '@/components/dashboard/topbar/dashboard-topbar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const pathname = usePathname();
  const isExamBuilder = /^\/dashboard\/exams\/(?:new|[^/]+\/edit)\/?$/.test(pathname ?? '');
  const isCalendarPage = pathname === '/dashboard/calendar';
  return (
    <DashboardProvider>
      <SidebarProvider
        defaultOpen
        className={`dashboard-shell min-h-svh w-full ${isExamBuilder ? 'h-[100dvh] overflow-hidden' : ''}`}
        style={
          {
            '--sidebar-width': '7rem',
            '--sidebar-width-icon': '3.75rem',
          } as CSSProperties
        }
      >
        <AppSidebar />
        <SidebarInset
          className={cn(
            'dashboard-main-bg flex min-h-svh min-w-0 w-full flex-1 flex-col bg-background transition-[margin,width] duration-200 ease-linear',
            (isExamBuilder || isCalendarPage) && 'h-[100dvh] overflow-hidden',
          )}
        >
          <DashboardTopbar />
          <div
            className={cn(
              'flex min-h-0 min-w-0 flex-1 flex-col',
              isCalendarPage ? 'overflow-hidden' : 'custom-scrollbar custom-scrollbar-light overflow-y-auto',
            )}
          >
            <div
              className={cn(
                'mx-auto w-full max-w-full flex-1',
                isExamBuilder && 'min-w-0',
                isCalendarPage && 'flex min-h-0 min-w-0 flex-col px-3 py-2 md:px-5 md:py-3 lg:px-6',
                !isExamBuilder &&
                  !isCalendarPage &&
                  'px-4 py-6 md:px-6 md:py-8 lg:px-8 xl:max-w-[1600px]',
              )}
            >
              {children}
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </DashboardProvider>
  );
}
