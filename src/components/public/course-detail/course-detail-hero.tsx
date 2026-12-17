'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { CatalogCourseDetail } from '@/types/catalog';
import {
  formatCatalogLanguage,
  formatCatalogLevel,
  formatPublishedDate,
  getPrimaryCategoryName,
} from '@/lib/catalog-utils';
import { PublicCatalogHeroLayout } from '@/components/public/public-catalog-hero-layout';
import { RatingStars } from '@/components/reviews/RatingStars';
import { useCourseReviewSummary } from '@/hooks/use-reviews';

interface CourseDetailHeroProps {
  course: CatalogCourseDetail;
}

export function CourseDetailHero({ course }: CourseDetailHeroProps) {
  const primaryCategory = course.categories[0];
  const instructorName = course.instructor.name ?? 'Instructor';
  const { data: summary } = useCourseReviewSummary(course.slug);
  const hasReviews = Boolean(summary && summary.totalReviews > 0);

  return (
    <PublicCatalogHeroLayout>
      <nav className="flex flex-wrap items-center gap-1 text-sm text-panel-muted">
        <Link href="/courses" className="transition-colors hover:text-panel-foreground">
          Courses
        </Link>
        {primaryCategory ? (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              href={`/courses?category=${primaryCategory.slug}`}
                    className="transition-colors hover:text-panel-foreground"
            >
              {primaryCategory.name}
            </Link>
          </>
        ) : null}
      </nav>

      <div className="flex flex-wrap gap-2">
        <span className="border border-[color:var(--glass-border)] bg-[color:var(--glass)] px-2 py-0.5 text-xs font-semibold uppercase tracking-wide">
          {getPrimaryCategoryName(course)}
        </span>
        <span className="border border-[color:var(--glass-border)] bg-[color:var(--glass)] px-2 py-0.5 text-xs font-semibold uppercase tracking-wide">
          {formatCatalogLevel(course.level)}
        </span>
      </div>

      <h1 className="!text-2xl font-bold leading-tight !text-panel-foreground sm:!text-3xl lg:!text-[2rem]">
        {course.title}
      </h1>

      {course.subtitle ? (
        <p className="max-w-3xl text-base text-panel-subtle sm:text-lg">{course.subtitle}</p>
      ) : null}

      {hasReviews && summary ? (
        <a
          href="#reviews"
          className="inline-flex flex-wrap items-center gap-2 text-sm transition-opacity hover:opacity-90"
        >
                <span className="text-base font-bold tabular-nums text-[color:var(--catalog-hero-accent)]">
            {summary.averageRating.toFixed(1)}
          </span>
          <RatingStars value={summary.averageRating} size="sm" />
                <span className="font-medium text-[color:var(--catalog-hero-highlight)] underline underline-offset-2">
            ({summary.totalReviews.toLocaleString()} rating
            {summary.totalReviews === 1 ? '' : 's'})
          </span>
        </a>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-panel-subtle">
        <span>
          Created by{' '}
          <span className="font-medium text-[color:var(--catalog-hero-highlight)] underline-offset-2 hover:underline">
            {instructorName}
          </span>
        </span>
        <span className="hidden h-1 w-1 bg-white/40 sm:inline-block" />
        <span>{course.institution.name}</span>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-panel-muted">
        <span>Last updated {formatPublishedDate(course.publishedAt)}</span>
        <span className="hidden h-1 w-1 bg-white/40 sm:inline-block" />
        <span>{formatCatalogLanguage(course.language)}</span>
      </div>
    </PublicCatalogHeroLayout>
  );
}