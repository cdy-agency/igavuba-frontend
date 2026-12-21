import {
  EXAM_DRAFT_REVISION_LIVE,
  EXAM_DRAFT_REVISION_STANDALONE,
  buildExamDraftScope,
  examDraftScopeKey,
  normalizeExamDraftScope,
  resolveExamDraftRevisionId,
  resolveLogicalExamId,
} from './exam-draft-scope';

describe('exam-draft-scope', () => {
  it('resolveLogicalExamId prefers logicalExamId', () => {
    expect(resolveLogicalExamId({ id: 'phys-1', logicalExamId: 'logical-1' })).toBe('logical-1');
    expect(resolveLogicalExamId({ id: 'phys-2', logicalExamId: null })).toBe('phys-2');
  });

  it('buildExamDraftScope validates required fields', () => {
    expect(
      buildExamDraftScope({
        userId: 'user-1',
        logicalExamId: 'logical-1',
        revisionId: EXAM_DRAFT_REVISION_STANDALONE,
      }),
    ).toEqual({
      userId: 'user-1',
      logicalExamId: 'logical-1',
      revisionId: EXAM_DRAFT_REVISION_STANDALONE,
    });
    expect(() =>
      buildExamDraftScope({ userId: '', logicalExamId: 'l', revisionId: 'r' }),
    ).toThrow();
  });

  it('resolveExamDraftRevisionId for standalone and course states', () => {
    expect(resolveExamDraftRevisionId({ standalone: true })).toBe(EXAM_DRAFT_REVISION_STANDALONE);
    expect(
      resolveExamDraftRevisionId({ standalone: false, coursePublished: true }),
    ).toBe(EXAM_DRAFT_REVISION_LIVE);
    expect(
      resolveExamDraftRevisionId({
        standalone: false,
        coursePublished: true,
        hasUnpublishedChanges: true,
        activeRevisionWorkspaceId: 'ws-draft-1',
      }),
    ).toBe('ws-draft-1');
    expect(
      resolveExamDraftRevisionId({
        standalone: false,
        coursePublished: false,
      }),
    ).toBe(EXAM_DRAFT_REVISION_LIVE);
    expect(
      resolveExamDraftRevisionId({
        standalone: false,
        coursePublished: false,
        hasUnpublishedChanges: true,
        activeRevisionWorkspaceId: 'ws-draft-1',
      }),
    ).toBe('ws-draft-1');
    expect(
      resolveExamDraftRevisionId({
        standalone: false,
        coursePublished: true,
        hasUnpublishedChanges: false,
        activeRevisionWorkspaceId: 'ws-stale',
      }),
    ).toBe(EXAM_DRAFT_REVISION_LIVE);
  });

  it('normalizeExamDraftScope maps v1 examId to logicalExamId', () => {
    const normalized = normalizeExamDraftScope({
      userId: 'u',
      examId: 'phys-old',
      revisionId: 'live',
    });
    expect(normalized.logicalExamId).toBe('phys-old');
    expect(examDraftScopeKey({ userId: 'u', examId: 'phys-old', revisionId: 'live' })).toBe(
      examDraftScopeKey({
        userId: 'u',
        logicalExamId: 'phys-old',
        revisionId: 'live',
      }),
    );
  });
});