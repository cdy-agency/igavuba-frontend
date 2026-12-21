'use client';

import { createContext, useContext, type ReactNode } from 'react';
import {
  defaultGradingWorkspaceListFilters,
  type GradingWorkspaceListFilters,
} from './grading-workspace-sidebar-filters';

const GradingWorkspaceFilterContext = createContext<GradingWorkspaceListFilters>(
  defaultGradingWorkspaceListFilters,
);

export function GradingWorkspaceFilterProvider({
  filters,
  children,
}: {
  filters: GradingWorkspaceListFilters;
  children: ReactNode;
}) {
  return (
    <GradingWorkspaceFilterContext.Provider value={filters}>
      {children}
    </GradingWorkspaceFilterContext.Provider>
  );
}

export function useGradingWorkspaceFilters() {
  return useContext(GradingWorkspaceFilterContext);
}

export type GradingQuestionFilterMeta = {
  isManual: boolean;
  needsGrading: boolean;
};

export function matchesGradingQuestionFilters(
  meta: GradingQuestionFilterMeta,
  filters: GradingWorkspaceListFilters,
) {
  if (filters.needsGradingOnly && !meta.needsGrading) {
    return false;
  }

  if (filters.autoGraded || filters.manualGraded) {
    const matchesAuto = filters.autoGraded && !meta.isManual;
    const matchesManual = filters.manualGraded && meta.isManual;
    if (!matchesAuto && !matchesManual) {
      return false;
    }
  }

  return true;
}

export function countActiveQuestionViewFilters(filters: GradingWorkspaceListFilters) {
  let count = 0;
  if (filters.needsGradingOnly) count += 1;
  if (filters.autoGraded) count += 1;
  if (filters.manualGraded) count += 1;
  return count;
}