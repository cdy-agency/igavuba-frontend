'use client';

import {
  countActiveQuestionViewFilters,
  useGradingWorkspaceFilters,
} from './grading-workspace-filter-context';

export function GradingQuestionListHint({
  visibleCount,
  totalCount,
}: {
  visibleCount: number;
  totalCount: number;
}) {
  const filters = useGradingWorkspaceFilters();
  const active = countActiveQuestionViewFilters(filters);

  if (active === 0 || totalCount === 0) {
    return null;
  }

  return (
    <p className="text-xs text-muted-foreground">
      Showing {visibleCount} of {totalCount} questions
      <span className="ml-1">· filter active</span>
    </p>
  );
}