import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Shared navy hero shell for `/courses/[slug]` and `/contact`. */
export function PublicCatalogHeroLayout({
  children,
  aside,
  className,
}: {
  children: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('catalog-hero-shell', className)}>
      <div className="mx-auto max-w-7xl px-4 py-8 lg:py-10">
        <div className="grid items-center gap-8 lg:min-h-[17.5rem] lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-4">{children}</div>
          <div className="flex w-full items-center justify-center lg:max-w-[340px] lg:justify-end">
            {aside ?? <div className="hidden w-full lg:block" aria-hidden />}
          </div>
        </div>
      </div>
    </section>
  );
}