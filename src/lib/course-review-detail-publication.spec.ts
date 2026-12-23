import { CourseLifecycleStatus } from '@/types/course-status';
import { CourseRevisionStatus } from '@/types/course-revision';
import {
  buildInitialPublishCheckpoint,
  buildInitialReviewApproveCheckpoint,
  buildRevisionReviewApproveCheckpoint,
} from './exam-draft-course-publication';
import { CourseAccessType, type Course } from '@/types/course';
import { ExamDraftPublicationCoordinator } from './exam-draft-publication';

const baseCourse = {
  id: 'course-1',
  title: 'Course',
  slug: 'course',
  status: CourseLifecycleStatus.DRAFT,
  shortDescription: null,
  description: null,
  thumbnail: null,
  previewVideo: null,
  level: null,
  language: null,
  institutionId: 'inst-1',
  departmentId: null,
  lecturerId: null,
  createdById: 'user-1',
  ownerId: 'user-1',
  ownerAssignedAt: null,
  ownerAssignedById: null,
  lastOwnershipTransferAt: null,
  updatedById: null,
  createdAt: '',
  updatedAt: '',
  institution: { id: 'inst-1', name: 'I', slug: 'i', logo: null },
  department: null,
  lecturer: null,
  owner: { id: 'user-1', name: 'Owner', email: 'o@example.com', role: 'LECTURER' },
  createdBy: { id: 'user-1', name: 'Owner', email: 'o@example.com' },
  updatedBy: null,
  ownerAssignedBy: null,
  estimatedHours: null,
  accessType: CourseAccessType.INTERNAL_ONLY,
  publicPrice: null,
  skills: [],
  tools: [],
} satisfies Course;

describe('course review detail publication checkpoints', () => {
  it('allows initial review approve only while under review', () => {
    expect(
      buildInitialReviewApproveCheckpoint({
        ...baseCourse,
        status: CourseLifecycleStatus.UNDER_REVIEW,
      }).ok,
    ).toBe(true);
    expect(
      buildInitialReviewApproveCheckpoint({
        ...baseCourse,
        status: CourseLifecycleStatus.APPROVED,
      }).ok,
    ).toBe(false);
  });

  it('allows revision approve only for under-review draft workspace', () => {
    const course: Course = {
      ...baseCourse,
      status: CourseLifecycleStatus.PUBLISHED,
      hasUnpublishedChanges: true,
      activeRevisionWorkspaceId: 'ws-1',
      revisionStatus: CourseRevisionStatus.UNDER_REVIEW,
    };
    expect(buildRevisionReviewApproveCheckpoint(course).ok).toBe(true);
    expect(
      buildRevisionReviewApproveCheckpoint({
        ...course,
        revisionStatus: CourseRevisionStatus.DRAFT,
      }).ok,
    ).toBe(false);
  });

  it('blocks coordinator publish when mounted sync reports conflict', async () => {
    const coordinator = new ExamDraftPublicationCoordinator();
    coordinator.register({
      logicalExamId: 'logical-exam-1',
      syncScopeForPublication: async () => ({
        ok: false,
        reason: 'conflict',
        message: 'Exam edits conflict',
      }),
    });

    const result = await coordinator.prepareForPublication({
      userId: 'admin-1',
      courseId: 'course-1',
      revisionId: 'ws-1',
      intent: 'publish',
      courseLogicalExamIds: ['logical-exam-1'],
      examLabels: [
        {
          logicalExamId: 'logical-exam-1',
          physicalExamId: 'exam-1',
          title: 'Final',
        },
      ],
      storage: { listOperationsForUserRevision: async () => [] } as never,
      verifyCheckpoint: async () => ({ ok: true, revisionId: 'ws-1' }),
      syncUnmountedScopes: async () => null,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('conflict');
  });

  it('permits publish when sync succeeds', async () => {
    const coordinator = new ExamDraftPublicationCoordinator();
    coordinator.register({
      logicalExamId: 'logical-exam-1',
      syncScopeForPublication: async () => ({ ok: true, physicalExamId: 'exam-1' }),
    });

    const result = await coordinator.prepareForPublication({
      userId: 'admin-1',
      courseId: 'course-1',
      revisionId: 'live',
      intent: 'publish',
      courseLogicalExamIds: ['logical-exam-1'],
      examLabels: [],
      storage: { listOperationsForUserRevision: async () => [] } as never,
      verifyCheckpoint: async () => ({ ok: true, revisionId: 'live' }),
      syncUnmountedScopes: async () => null,
    });

    expect(result).toEqual({ ok: true });
    expect(
      buildInitialPublishCheckpoint({
        ...baseCourse,
        status: CourseLifecycleStatus.APPROVED,
      }).ok,
    ).toBe(true);
  });
});