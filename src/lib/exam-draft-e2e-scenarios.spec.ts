import 'fake-indexeddb/auto';
import { ExamDraftStorage, EXAM_DRAFT_DB_NAME } from './exam-draft-storage';
import { buildExamDraftScope, EXAM_DRAFT_REVISION_LIVE } from './exam-draft-scope';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import { examCloneMappingToQuestionIdMapping } from './exam-draft-mapping';
import { replayExamDraftOperation } from './exam-draft-replay';
import * as examApi from '@/api/exam.api';

jest.mock('@/api/exam.api');

/**
 * Scenario-level coverage for Phase 2 review checklist (automated; no browser).
 */
describe('exam draft instructor scenarios', () => {
  beforeEach(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(EXAM_DRAFT_DB_NAME);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => resolve();
    });
  });

  const scopeFor = (suffix: string) =>
    buildExamDraftScope({
      userId: 'u1',
      logicalExamId: `logic-e2e-${suffix}`,
      revisionId: EXAM_DRAFT_REVISION_LIVE,
    });

  const cloneMapping = examCloneMappingToQuestionIdMapping({
    liveContentId: 'c-live',
    draftContentId: 'c-draft',
    liveExamId: 'exam-live',
    draftExamId: 'exam-draft',
    logicalExamId: 'logic-e2e',
    questionIdMap: { 'q-live': 'q-draft' },
    optionIdMap: { 'o-live': 'o-draft' },
  });

  it('refresh recovery: pending ops remain until replay ack', async () => {
    const storage = new ExamDraftStorage();
    const liveScope = scopeFor('refresh');
    await storage.saveChange(
      {
        scope: liveScope,
        physicalExamId: 'exam-live',
        baseVersion: null,
        localRevision: 1,
        updatedAt: Date.now(),
        data: { meta: { title: 'Recovered title' } },
      },
      {
        id: 'op-meta',
        scope: liveScope,
        physicalExamId: 'exam-live',
        entityId: 'exam-live',
        kind: EXAM_DRAFT_KIND.examPatch,
        payload: { title: 'Recovered title' },
        sequence: 1,
        createdAt: Date.now(),
        attempts: 0,
        nextAttemptAt: 0,
        status: 'pending',
      },
    );

    const afterReload = await storage.readDraft(liveScope);
    expect(afterReload?.data).toEqual({ meta: { title: 'Recovered title' } });
    expect(await storage.listOperations(liveScope)).toHaveLength(1);
  });

  it('offline: operation stays pending when replay is skipped', async () => {
    const storage = new ExamDraftStorage();
    const liveScope = scopeFor('offline');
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
        id: 'op-offline',
        scope: liveScope,
        physicalExamId: 'exam-live',
        entityId: 'q1',
        kind: EXAM_DRAFT_KIND.questionPatch,
        payload: { title: 'Offline edit' },
        questionIdentity: { kind: 'question', sourceQuestionId: 'q1' },
        sequence: 1,
        createdAt: Date.now(),
        attempts: 0,
        nextAttemptAt: 0,
        status: 'pending',
      },
    );
    expect((await storage.listOperations(liveScope))[0]?.status).toBe('pending');
  });

  it('revision transition + pending patch remaps to draft question id', async () => {
    const storage = new ExamDraftStorage();
    const liveScope = scopeFor('revision');
    const draftScope = buildExamDraftScope({
      userId: 'u1',
      logicalExamId: liveScope.logicalExamId,
      revisionId: 'ws-1',
    });

    await storage.saveChange(
      {
        scope: liveScope,
        physicalExamId: 'exam-live',
        baseVersion: null,
        localRevision: 1,
        updatedAt: Date.now(),
        data: { revisionIdMapping: cloneMapping },
      },
      {
        id: 'op-q',
        scope: liveScope,
        physicalExamId: 'exam-live',
        entityId: 'q-live',
        kind: EXAM_DRAFT_KIND.questionPatch,
        payload: { title: 'Edited' },
        questionIdentity: { kind: 'question', sourceQuestionId: 'q-live' },
        sequence: 1,
        createdAt: Date.now(),
        attempts: 0,
        nextAttemptAt: 0,
        status: 'pending',
      },
    );

    await storage.transitionRevision(liveScope, draftScope, { physicalExamId: 'exam-draft' });
    const op = (await storage.listOperations(draftScope))[0]!;
    const updateExamQuestion = jest
      .spyOn(examApi, 'updateExamQuestion')
      .mockResolvedValue({ success: true, message: '', data: {} as never });

    const result = await replayExamDraftOperation(op, {
      scopePhysicalExamId: 'exam-draft',
      revisionIdMapping: cloneMapping,
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });

    expect(result.outcome).toBe('acked');
    expect(updateExamQuestion).toHaveBeenCalledWith('q-draft', { title: 'Edited' });
  });

  it('retry after failure does not duplicate creates', async () => {
    const liveScope = scopeFor('retry');
    const createExamQuestion = jest
      .spyOn(examApi, 'createExamQuestion')
      .mockResolvedValueOnce({ success: true, message: '', data: { id: 'q-new' } as never })
      .mockRejectedValueOnce(new Error('duplicate guard'));

    const op = {
      id: 'op-create',
      scope: liveScope,
      physicalExamId: 'exam-live',
      entityId: 'client-q-9',
      kind: EXAM_DRAFT_KIND.questionCreate,
      payload: { title: 'N', type: 'SINGLE_CHOICE' as const, points: 1, clientQuestionId: 'client-q-9' },
      questionIdentity: {
        kind: 'question' as const,
        sourceQuestionId: 'client-q-9',
        clientQuestionId: 'client-q-9',
      },
      sequence: 1,
      createdAt: Date.now(),
      attempts: 1,
      nextAttemptAt: 0,
      status: 'pending' as const,
    };

    const first = await replayExamDraftOperation(op, {
      scopePhysicalExamId: 'exam-live',
      revisionIdMapping: null,
      clientQuestionIdToServerId: {},
      clientOptionIdToServerId: {},
    });
    expect(first.outcome).toBe('acked');
    expect(createExamQuestion).toHaveBeenCalledTimes(1);

    const second = await replayExamDraftOperation(op, {
      scopePhysicalExamId: 'exam-live',
      revisionIdMapping: null,
      clientQuestionIdToServerId: { 'client-q-9': 'q-new' },
      clientOptionIdToServerId: {},
    });
    expect(second.outcome).toBe('acked');
    expect(createExamQuestion).toHaveBeenCalledTimes(1);
  });
});