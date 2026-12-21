import 'fake-indexeddb/auto';
import { QueryClient } from '@tanstack/react-query';
import { EXAM_DRAFT_REVISION_LIVE } from './exam-draft-scope';
import {
  buildInitialPublishCheckpoint,
  buildRevisionWorkspaceCheckpoint,
  resolveExamDraftRevisionIdForCourse,
} from './exam-draft-course-publication';
import { CourseLifecycleStatus } from '@/types/course-status';
import { CourseAccessType, type Course } from '@/types/course';

jest.mock('./exam-draft-course-exams', () => ({
  fetchCourseExamDraftTargets: jest.fn(async () => [
    {
      logicalExamId: 'logical-exam-1',
      physicalExamId: 'exam-1',
      title: 'Module exam',
      moduleTitle: 'Week 1',
    },
  ]),
  formatCourseExamAttentionMessage: jest.fn(
    () => 'Exam "Module exam (Week 1)" has unsaved or unsynced changes.',
  ),
}));

jest.mock('./exam-draft-scope-replay', () => ({
  syncExamDraftScopeFromStorage: jest.fn(async () => ({
    remaining: [{ id: 'op-1' }],
    blocked: { status: 'editing', blocked: 'pending_sync', message: 'pending' },
    physicalExamId: 'exam-1',
  })),
}));

import { prepareCourseExamDraftsForAction } from './exam-draft-course-publication';
import { ExamDraftPublicationCoordinator } from './exam-draft-publication';
import { ExamDraftStorage } from './exam-draft-storage';

describe('exam draft course publication', () => {
  const draftCourse = {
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

  it('resolves live revision bucket for unpublished courses', () => {
    expect(resolveExamDraftRevisionIdForCourse(draftCourse)).toBe(EXAM_DRAFT_REVISION_LIVE);
    expect(buildInitialPublishCheckpoint(draftCourse).ok).toBe(true);
  });

  it('prepares initial publish against course exam scopes', async () => {
    const storage = new ExamDraftStorage();
    const queryClient = new QueryClient();
    const spy = jest
      .spyOn(ExamDraftPublicationCoordinator.prototype, 'prepareForPublication')
      .mockResolvedValue({ ok: true });

    await prepareCourseExamDraftsForAction({
      course: draftCourse,
      userId: 'user-1',
      queryClient,
      storage,
      intent: 'publish',
      verifyCheckpoint: buildInitialPublishCheckpoint,
      refetchCourse: async () => draftCourse,
    });

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        revisionId: EXAM_DRAFT_REVISION_LIVE,
        courseLogicalExamIds: ['logical-exam-1'],
        intent: 'publish',
      }),
    );
    spy.mockRestore();
  });

  it('blocks revision workspace actions when checkpoint fails', () => {
    const published: Course = {
      ...draftCourse,
      status: CourseLifecycleStatus.PUBLISHED,
      hasUnpublishedChanges: true,
      activeRevisionWorkspaceId: 'ws-1',
    };
    expect(buildRevisionWorkspaceCheckpoint(published).ok).toBe(true);
    expect(
      buildRevisionWorkspaceCheckpoint({
        ...published,
        hasUnpublishedChanges: false,
        activeRevisionWorkspaceId: null,
      }).ok,
    ).toBe(false);
  });
});