'use client';

import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

const underlineSpring = { type: 'spring' as const, stiffness: 420, damping: 34, mass: 0.85 };

export function CalendarSegmentTabs<T extends string>({
  value,
  onChange,
  items,
  className,
  indicatorLayoutId = 'calendar-segment-tab-underline',
}: {
  value: T;
  onChange: (value: T) => void;
  items: Array<{ value: T; label: string; count?: number }>;
  className?: string;
  /** Use distinct ids when multiple tab bars appear on one screen */
  indicatorLayoutId?: string;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      className={cn(
        'flex gap-5 overflow-x-auto border-b border-border/60 custom-scrollbar custom-scrollbar-light',
        className,
      )}
    >
      {items.map((item) => {
        const isActive = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.value)}
            className={cn(
              'relative shrink-0 rounded-sm px-1 pb-2.5 pt-1 text-sm font-medium transition-[color,opacity] duration-200 ease-out',
              'outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1',
              isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="relative z-[1] inline-flex items-center">
              {item.label}
              {item.count !== undefined && item.count > 0 ? (
                <motion.span
                  key={`${item.value}-${item.count}`}
                  initial={reduceMotion ? false : { opacity: 0.6, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.18 }}
                  className="ml-1.5 text-xs font-normal text-muted-foreground"
                >
                  ({item.count})
                </motion.span>
              ) : null}
            </span>
            {isActive ? (
              <motion.span
                layoutId={indicatorLayoutId}
                className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary"
                transition={reduceMotion ? { duration: 0 } : underlineSpring}
                aria-hidden
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function SegmentTabPanel({
  tabKey,
  children,
  className,
}: {
  tabKey: string;
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={tabKey}
        role="tabpanel"
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
        transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.25, 0.1, 0.25, 1] }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}