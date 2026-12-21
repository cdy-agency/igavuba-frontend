import type { GradingWorkspaceLearnerRow } from './assessment-grading-workspace';
import type {
  GradingWorkspaceListFilters,
  GradingWorkspaceSort,
} from './grading-workspace-sidebar-filters';

function compareNames(left: GradingWorkspaceLearnerRow, right: GradingWorkspaceLearnerRow) {
  const leftKey = (left.name || left.email).toLowerCase();
  const rightKey = (right.name || right.email).toLowerCase();
  return leftKey.localeCompare(rightKey);
}

function sortRows(rows: GradingWorkspaceLearnerRow[], sort: GradingWorkspaceSort) {
  const copy = [...rows];
  copy.sort((left, right) => {
    switch (sort) {
      case 'name_asc':
        return compareNames(left, right);
      case 'ungraded_first': {
        if (left.needsGrading !== right.needsGrading) {
          return left.needsGrading ? -1 : 1;
        }
        return compareNames(left, right);
      }
      case 'score_high': {
        const leftScore = left.scorePercent ?? -1;
        const rightScore = right.scorePercent ?? -1;
        if (leftScore !== rightScore) return rightScore - leftScore;
        return compareNames(left, right);
      }
      case 'score_low': {
        const leftScore = left.scorePercent ?? 101;
        const rightScore = right.scorePercent ?? 101;
        if (leftScore !== rightScore) return leftScore - rightScore;
        return compareNames(left, right);
      }
      case 'submitted_desc':
      default: {
        const leftTime = left.submittedAt ? Date.parse(left.submittedAt) : 0;
        const rightTime = right.submittedAt ? Date.parse(right.submittedAt) : 0;
        if (leftTime !== rightTime) return rightTime - leftTime;
        return compareNames(left, right);
      }
    }
  });
  return copy;
}

export function filterGradingWorkspaceRows(
  rows: GradingWorkspaceLearnerRow[],
  search: string,
  filters: GradingWorkspaceListFilters,
): GradingWorkspaceLearnerRow[] {
  const query = search.trim().toLowerCase();

  let filtered = rows.filter((row) => {
    if (filters.needsGradingOnly && !row.needsGrading) return false;
    if (filters.unpublishedOnly && row.isPublished) return false;

    if (filters.autoGraded || filters.manualGraded) {
      const isAuto = row.gradingMode === 'auto';
      const isManual = row.gradingMode === 'manual' || row.gradingMode === 'mixed';
      const matchesAuto = filters.autoGraded && isAuto;
      const matchesManual = filters.manualGraded && isManual;
      if (!matchesAuto && !matchesManual) return false;
    }

    if (!query) return true;
    return (
      row.name.toLowerCase().includes(query) ||
      row.email.toLowerCase().includes(query)
    );
  });

  filtered = sortRows(filtered, filters.sort);
  return filtered;
}

export function groupGradingWorkspaceRows(rows: GradingWorkspaceLearnerRow[]) {
  const unpublished = rows.filter((row) => !row.isPublished);
  const published = rows.filter((row) => row.isPublished);
  return { unpublished, published };
}