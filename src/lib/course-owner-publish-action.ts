import type { Course } from '@/types/course';
import { CourseLifecycleStatus, isCourseOwnerEditable } from '@/types/course-status';
import { CourseRevisionStatus } from '@/types/course-revision';
import { UserRole } from '@/types/enum';

export type CourseOwnerPublishActionId =
  | 'publish_initial'
  | 'submit_for_review'
  | 'resubmit_for_review'
  | 'publish_approved'
  | 'submit_revision'
  | 'resubmit_revision';

export type CourseOwnerPublishUiAction = {
  id: CourseOwnerPublishActionId;
  label: string;
  emphasis: 'success' | 'primary';
};

export function resolveCourseOwnerPublishUiAction(input: {
  course: Course;
  isOwner: boolean;
  role: UserRole | null | undefined;
  requireCourseApproval: boolean;
  canResubmit: boolean;
}): CourseOwnerPublishUiAction | null {
  const { course, isOwner, role, requireCourseApproval, canResubmit } = input;
  const isInstitutionAdmin = role === UserRole.INSTITUTION_ADMIN;

  const readOnly = !isCourseOwnerEditable(course.status, {
    isOwner,
    hasUnpublishedChanges: course.hasUnpublishedChanges,
    revisionStatus: course.revisionStatus,
  });

  if (readOnly || (!isOwner && !isInstitutionAdmin)) {
    return null;
  }

  const canPublishDirectly =
    !requireCourseApproval &&
    (course.status === CourseLifecycleStatus.DRAFT ||
      course.status === CourseLifecycleStatus.CHANGES_REQUESTED) &&
    (isOwner || isInstitutionAdmin);

  const canPublish =
    requireCourseApproval
      ? course.status === CourseLifecycleStatus.APPROVED && (isOwner || isInstitutionAdmin)
      : canPublishDirectly;

  if (course.status === CourseLifecycleStatus.DRAFT && !requireCourseApproval && canPublishDirectly) {
    return { id: 'publish_initial', label: 'Publish course', emphasis: 'success' };
  }

  if (course.status === CourseLifecycleStatus.DRAFT && requireCourseApproval) {
    return { id: 'submit_for_review', label: 'Submit for review', emphasis: 'primary' };
  }

  if (
    course.status === CourseLifecycleStatus.CHANGES_REQUESTED &&
    !requireCourseApproval &&
    canPublishDirectly
  ) {
    return { id: 'publish_initial', label: 'Publish course', emphasis: 'success' };
  }

  if (course.status === CourseLifecycleStatus.CHANGES_REQUESTED && canResubmit) {
    return { id: 'resubmit_for_review', label: 'Resubmit', emphasis: 'primary' };
  }

  if (course.status === CourseLifecycleStatus.APPROVED && canPublish) {
    return { id: 'publish_approved', label: 'Publish course', emphasis: 'success' };
  }

  if (course.status === CourseLifecycleStatus.UNDER_REVIEW) {
    return null;
  }

  if (course.status === CourseLifecycleStatus.PUBLISHED) {
    const revisionStatus = course.revisionStatus;
    const hasRevision = course.hasUnpublishedChanges && revisionStatus;

    if (hasRevision && revisionStatus === CourseRevisionStatus.DRAFT) {
      return {
        id: 'submit_revision',
        label: requireCourseApproval ? 'Submit revision' : 'Publish revision',
        emphasis: 'primary',
      };
    }

    if (hasRevision && revisionStatus === CourseRevisionStatus.CHANGES_REQUESTED && canResubmit) {
      return {
        id: 'resubmit_revision',
        label: requireCourseApproval ? 'Resubmit revision' : 'Publish revision',
        emphasis: 'primary',
      };
    }
  }

  return null;
}