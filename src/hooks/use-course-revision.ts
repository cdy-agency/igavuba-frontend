'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  approveCourseRevision,
  getCourseRevisionComments,
  getCourseRevisionCompare,
  getCourseRevisionQueue,
  discardCourseRevision,
  requestCourseRevisionChanges,
  resubmitCourseRevision,
  startCourseRevision,
  submitCourseRevision,
} from '@/api/course-revision.api';
import type { CourseRevisionListQuery } from '@/types/course-revision';
import type { ReviewCommentInput } from '@/types/course-review';
import { courseQueryKeys } from '@/hooks/use-courses';
import { moduleQueryKeys } from '@/hooks/use-course-modules';
import { moduleContentQueryKeys } from '@/hooks/use-module-contents';
import { courseReviewQueryKeys } from '@/hooks/use-course-review';
import { getApiErrorMessage } from '@/lib/auth';
import { toast } from '@/lib/toast';
import { clearRevisionBootstrapLock } from '@/components/course-builder/course-revision-bootstrap';
import { markCourseRevisionPublishSettled } from '@/lib/course-revision-publish-guard';

export const courseRevisionQueryKeys = {
  all: ['course-revisions'] as const,
  queue: (params: CourseRevisionListQuery) => ['course-revisions', 'queue', params] as const,
  compare: (courseId: string) => ['course-revisions', 'compare', courseId] as const,
  comments: (courseId: string) => ['course-revisions', 'comments', courseId] as const,
};

function invalidateRevisionQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  courseId?: string,
  revisionClosed = false,
) {
  queryClient.invalidateQueries({ queryKey: courseRevisionQueryKeys.all, refetchType: revisionClosed ? 'none' : 'active' });
  queryClient.invalidateQueries({ queryKey: courseReviewQueryKeys.all });
  queryClient.invalidateQueries({ queryKey: courseQueryKeys.all });
  queryClient.invalidateQueries({ queryKey: ['learning'] });
  queryClient.invalidateQueries({ queryKey: ['progress'] });
  queryClient.invalidateQueries({ queryKey: ['quiz-attempts'] });
  queryClient.invalidateQueries({ queryKey: ['module-contents'], refetchType: revisionClosed ? 'none' : 'active' });
  if (courseId) {
    if (!revisionClosed) {
      queryClient.invalidateQueries({ queryKey: courseRevisionQueryKeys.compare(courseId) });
      queryClient.invalidateQueries({ queryKey: courseRevisionQueryKeys.comments(courseId) });
    }
    queryClient.invalidateQueries({ queryKey: courseQueryKeys.detail(courseId) });
    queryClient.invalidateQueries({ queryKey: moduleQueryKeys.list(courseId) });
    queryClient.invalidateQueries({ queryKey: courseReviewQueryKeys.history(courseId) });
  }
}

export function useCourseRevisionQueue(params: CourseRevisionListQuery, enabled = true) {
  return useQuery({
    queryKey: courseRevisionQueryKeys.queue(params),
    queryFn: () => getCourseRevisionQueue(params),
    enabled,
  });
}

export function useCourseRevisionCompare(courseId: string, enabled = true) {
  return useQuery({
    queryKey: courseRevisionQueryKeys.compare(courseId),
    queryFn: () => getCourseRevisionCompare(courseId),
    enabled: Boolean(courseId) && enabled,
    select: (response) => response.data,
  });
}

export function useCourseRevisionComments(courseId: string, enabled = true) {
  return useQuery({
    queryKey: courseRevisionQueryKeys.comments(courseId),
    queryFn: () => getCourseRevisionComments(courseId),
    enabled: Boolean(courseId) && enabled,
    select: (response) => response.data,
  });
}

export type StartCourseRevisionInput = {
  courseId: string;
  /** When true, never show a toast (used by builder bootstrap). */
  silent?: boolean;
};

export function useStartCourseRevision() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId }: StartCourseRevisionInput) => startCourseRevision(courseId),
    onSuccess: (response, { courseId, silent }) => {
      const alreadyExists = response.data?.alreadyExists === true;
      if (!silent && !alreadyExists) {
        toast.success(response.message || 'Draft revision started.');
      }
      invalidateRevisionQueries(queryClient, courseId);
    },
    onError: (error, { silent }) => {
      if (!silent) {
        toast.error(getApiErrorMessage(error, 'Unable to start draft revision.'));
      }
    },
  });
}

export function useSubmitCourseRevision() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (courseId: string) => submitCourseRevision(courseId),
    onSuccess: (response, courseId) => {
      clearRevisionBootstrapLock(courseId);
      const published = response.data?.hasUnpublishedChanges === false;
      if (published) {
        markCourseRevisionPublishSettled(courseId);
      }
      toast.success(
        response.message ||
          (published ? 'Revision published successfully.' : 'Revision submitted for review.'),
      );
      if (response.data) {
        queryClient.setQueriesData(
          { queryKey: courseQueryKeys.all },
          (existing: { data?: { id?: string } } | undefined) => {
            if (!existing || !('data' in existing) || !existing.data) return existing;
            if (existing.data.id !== courseId && existing.data.id !== response.data?.id) {
              return existing;
            }
            return { ...existing, data: { ...existing.data, ...response.data } };
          },
        );
      }
      invalidateRevisionQueries(queryClient, courseId, published);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Unable to submit revision.'));
    },
  });
}

export function useResubmitCourseRevision() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (courseId: string) => resubmitCourseRevision(courseId),
    onSuccess: (response, courseId) => {
      clearRevisionBootstrapLock(courseId);
      toast.success(response.message || 'Revision resubmitted successfully.');
      const published = response.data?.hasUnpublishedChanges === false;
      if (published) {
        markCourseRevisionPublishSettled(courseId);
        queryClient.setQueriesData(
          { queryKey: courseQueryKeys.all },
          (existing: { data?: { id?: string } } | undefined) => {
            if (!existing?.data || existing.data.id !== courseId) return existing;
            return { ...existing, data: { ...existing.data, ...response.data } };
          },
        );
      }
      invalidateRevisionQueries(queryClient, courseId, published);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Unable to resubmit revision.'));
    },
  });
}

export function useApproveCourseRevision() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (courseId: string) => approveCourseRevision(courseId),
    onSuccess: (response, courseId) => {
      clearRevisionBootstrapLock(courseId);
      markCourseRevisionPublishSettled(courseId);
      toast.success(response.message || 'Revision approved and published.');
      if (response.data) {
        queryClient.setQueriesData(
          { queryKey: courseQueryKeys.all },
          (existing: { data?: { id?: string } } | undefined) => {
            if (!existing || !('data' in existing) || !existing.data) return existing;
            if (existing.data.id !== courseId) return existing;
            return { ...existing, data: { ...existing.data, ...response.data } };
          },
        );
      }
      invalidateRevisionQueries(queryClient, courseId, true);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Unable to approve revision.'));
    },
  });
}

export function useDiscardCourseRevision() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (courseId: string) => discardCourseRevision(courseId),
    onSuccess: (response, courseId) => {
      clearRevisionBootstrapLock(courseId);
      markCourseRevisionPublishSettled(courseId);
      toast.success(
        response.message ||
          'Draft discarded. Learners continue to see the published course.',
      );
      queryClient.setQueriesData(
        { queryKey: courseQueryKeys.all },
        (existing: { data?: { id?: string } } | undefined) => {
          if (!existing?.data || existing.data.id !== courseId) return existing;
          return { ...existing, data: { ...existing.data, hasUnpublishedChanges: false, revisionStatus: null, activeRevisionWorkspaceId: null } };
        },
      );
      invalidateRevisionQueries(queryClient, courseId, true);
      queryClient.invalidateQueries({ queryKey: ['course-modules'] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Unable to discard draft revision.'));
    },
  });
}

export function useRequestCourseRevisionChanges() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      courseId,
      comments,
    }: {
      courseId: string;
      comments: ReviewCommentInput[];
    }) => requestCourseRevisionChanges(courseId, comments),
    onSuccess: (response, variables) => {
      toast.success(response.message || 'Revision changes requested.');
      invalidateRevisionQueries(queryClient, variables.courseId);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Unable to request revision changes.'));
    },
  });
}
