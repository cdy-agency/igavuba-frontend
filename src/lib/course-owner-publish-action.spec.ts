import { resolveCourseOwnerPublishUiAction } from './course-owner-publish-action';
import type { Course } from '@/types/course';
import { CourseLifecycleStatus } from '@/types/course-status';
import { CourseRevisionStatus } from '@/types/course-revision';
import { UserRole } from '@/types/enum';

function baseCourse(overrides: Partial<Course> = {}): Course {
  return {
    id: 'course-1',
    ownerId: 'user-1',
    status: CourseLifecycleStatus.DRAFT,
    hasUnpublishedChanges: false,
    revisionStatus: null,
    activeRevisionWorkspaceId: null,
    institutionSettings: { requireCourseApproval: true },
    ...overrides,
  } as Course;
}

describe('resolveCourseOwnerPublishUiAction', () => {
  it('offers publish revision for owners on a published course draft', () => {
    const action = resolveCourseOwnerPublishUiAction({
      course: baseCourse({
        status: CourseLifecycleStatus.PUBLISHED,
        hasUnpublishedChanges: true,
        revisionStatus: CourseRevisionStatus.DRAFT,
        activeRevisionWorkspaceId: 'ws-1',
        institutionSettings: { requireCourseApproval: false },
      }),
      isOwner: true,
      role: UserRole.LECTURER,
      requireCourseApproval: false,
      canResubmit: false,
    });
    expect(action?.id).toBe('submit_revision');
    expect(action?.label).toBe('Publish revision');
  });

  it('hides actions while revision is under review', () => {
    const action = resolveCourseOwnerPublishUiAction({
      course: baseCourse({
        status: CourseLifecycleStatus.PUBLISHED,
        hasUnpublishedChanges: true,
        revisionStatus: CourseRevisionStatus.UNDER_REVIEW,
        activeRevisionWorkspaceId: 'ws-1',
      }),
      isOwner: true,
      role: UserRole.LECTURER,
      requireCourseApproval: true,
      canResubmit: false,
    });
    expect(action).toBeNull();
  });
});