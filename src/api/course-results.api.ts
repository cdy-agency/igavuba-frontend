import { apiClient } from './api-client';
import type {
  CourseLearnerResultDetail,
  CourseResultsData,
  CourseResultsMutationResponse,
  CourseResultsQueryParams,
  GradebookCourse,
  GradebookSortKey,
} from '@/types/course-results.types';
import type { PaginatedResponse } from '@/types/pagination';

export async function getGradebookSummary(params: { page: number; limit: number; search?: string; sortBy: GradebookSortKey; sortDirection: 'asc' | 'desc' }) {
  const response = await apiClient.get<PaginatedResponse<GradebookCourse>>('/courses/gradebook/summary', { params });
  return response.data;
}

export async function getCourseResults(
  courseIdOrSlug: string,
  params?: CourseResultsQueryParams,
) {
  const response = await apiClient.get<CourseResultsMutationResponse<CourseResultsData>>(
    `/courses/${courseIdOrSlug}/results`,
    { params },
  );
  return response.data;
}

export async function getCourseLearnerResult(
  courseIdOrSlug: string,
  learnerId: string,
) {
  const response = await apiClient.get<
    CourseResultsMutationResponse<CourseLearnerResultDetail>
  >(`/courses/${courseIdOrSlug}/results/${learnerId}`);
  return response.data;
}
