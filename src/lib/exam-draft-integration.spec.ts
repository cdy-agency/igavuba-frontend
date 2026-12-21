import 'fake-indexeddb/auto';
import { ExamDraftStorage } from './exam-draft-storage';
import { buildExamDraftScope, EXAM_DRAFT_REVISION_LIVE } from './exam-draft-scope';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import { examCloneMappingToQuestionIdMapping } from './exam-draft-mapping';
import { replayExamDraftOperation } from './exam-draft-replay';
import * as examApi from '@/api/exam.api';

jest.mock('@/api/exam.api');

const scope = () =>
  buildExamDraftScope({
    userId: 'user-1',
    logicalExamId: 'logical-exam-1',
    revisionId: EXAM_DRAFT_REVISION_LIVE,
  });

describe('exam draft integration', () => {
  it('persists a text patch and replays after revision transition with id map', async () => {
    const storage = new ExamDraftStorage();
    const liveScope = scope();
    const draftScope = buildExamDraftScope({
      userId: 'user-1',
      logicalExamId: 'logical-exam-1',
      revisionId: 'workspace-1',
    });

    await storage.saveChange(
      {
        scope: liveScope,
        physicalExamId: 'exam-live',
        baseVersion: null,
        localRevision: 1,
        updatedAt: Date.now(),
        data: {},
      },
      {
        id: 'op-text-1',
        scope: liveScope,
        physicalExamId: 'exam-live',
        entityId: 'q-live',
        kind: EXAM_DRAFT_KIND.questionPatch,
        payload: { title: 'Locally edited' },
        questionIdentity: { kind: 'question', sourceQuestionId: 'q-live' },
        sequence: 1,
        createdAt: Date.now(),
        attempts: 0,
        nextAttemptAt: 0,
        status: 'pending',
      },
    );

    const mapping = examCloneMappingToQuestionIdMapping({
      liveContentId: 'content-live',
      draftContentId: 'content-draft',
      liveExamId: 'exam-live',
      draftExamId: 'exam-draft',
      logicalExamId: 'logical-exam-1',
      questionIdMap: { 'q-live': 'q-draft' },
      optionIdMap: {},
    });

    await storage.transitionRevision(liveScope, draftScope, { physicalExamId: 'exam-draft' });

    const pending = await storage.listOperations(draftScope);
    expect(pending).toHaveLength(1);
    expect(pending[0]?.physicalExamId).toBe('exam-draft');

    const updateExamQuestion = jest
      .spyOn(examApi, 'updateExamQuestion')
      .mockResolvedValue({ success: true, message: '', data: {} as never });

    const replay = await replayExamDraftOperation(pending[0]!, {
      scopePhysicalExamId: 'exam-draft',
      revisionIdMapping: mapping,
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });

    expect(replay.outcome).toBe('acked');
    expect(updateExamQuestion).toHaveBeenCalledWith('q-draft', { title: 'Locally edited' });
  });
});