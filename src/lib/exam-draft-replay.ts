import {
  createExamQuestion,
  createExamQuestionOption,
  deleteExamQuestion,
  deleteExamQuestionOption,
  manageExamSection,
  reorderExamQuestions,
  updateExam,
  updateExamQuestion,
  updateExamQuestionOption,
  type UpdateExamPayload,
} from '@/api/exam.api';
import type { ExamMutationResponse } from '@/types/exam.types';
import type { ExamDraftOperation } from './exam-draft-storage';
import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import type { ExamQuestionIdMapping } from './exam-draft-question-identity';
import type {
  CreateQuestionOptionPayload,
  CreateQuestionPayload,
  Question,
  QuestionOption,
  UpdateQuestionOptionPayload,
  UpdateQuestionPayload,
} from '@/types/question';
import { remapQuestionIdList, remapSectionManageQuestionId } from './exam-draft-id-remap';
import { classifyReplayTransportError } from './exam-draft-replay-errors';
import {
  isClientGeneratedId,
  isMappedQuestionServerIdMisusedAsOption,
  outcomeForTargetFailure,
  resolveReplayTarget,
  type ResolveTargetResult,
} from './exam-draft-replay-target';
import {
  sanitizeQuestionPatchPayloadForApi,
  type QuestionPatchPayload,
} from './exam-draft-payload';

export type ExamDraftReplayOutcome = 'acked' | 'conflict' | 'retry' | 'defer' | 'failed';

export interface ExamDraftReplayContext {
  scopePhysicalExamId: string;
  revisionIdMapping: ExamQuestionIdMapping | null;
  revisionIdentityIncomplete?: boolean;
  clientQuestionIdToServerId: Record<string, string>;
  clientOptionIdToServerId: Record<string, string>;
}

function targetReplayOutcome(target: ResolveTargetResult): {
  outcome: ExamDraftReplayOutcome;
  integrityConflict?: boolean;
} {
  if (target.ok) {
    throw new Error('targetReplayOutcome requires a failed target');
  }
  const outcome = outcomeForTargetFailure(target.kind);
  return {
    outcome,
    integrityConflict: outcome === 'conflict',
  };
}

export async function replayExamDraftOperation(
  operation: ExamDraftOperation,
  ctx: ExamDraftReplayContext,
): Promise<{
  outcome: ExamDraftReplayOutcome;
  failedMessage?: string;
  integrityConflict?: boolean;
  createIds?: {
    clientQuestionId?: string;
    questionId?: string;
    clientOptionId?: string;
    optionId?: string;
  };
  cancelPendingClientOptionId?: string;
  cancelPendingClientQuestionId?: string;
  deletedQuestionId?: string;
  deletedOption?: { questionId: string; optionId: string };
  patchedOption?: {
    questionId: string;
    optionId: string;
    payload: UpdateQuestionOptionPayload;
  };
  reorderedQuestionIds?: string[];
  createdQuestion?: Question;
  createdOption?: QuestionOption & { questionId: string };
  patchedQuestion?: { questionId: string; data: Question };
  examMutationResponse?: ExamMutationResponse;
  replaceExamDetail?: boolean;
  transportError?: unknown;
}> {
  const physicalExamId = ctx.scopePhysicalExamId;
  const payload = operation.payload;

  const targetContext = {
    scopePhysicalExamId: ctx.scopePhysicalExamId,
    revisionIdMapping: ctx.revisionIdMapping,
    revisionIdentityIncomplete: ctx.revisionIdentityIncomplete,
    clientQuestionIdToServerId: ctx.clientQuestionIdToServerId,
    clientOptionIdToServerId: ctx.clientOptionIdToServerId,
  };

  try {
    switch (operation.kind) {
      case EXAM_DRAFT_KIND.examPatch: {
        const examMutationResponse = await updateExam(physicalExamId, payload as UpdateExamPayload);
        return { outcome: 'acked', examMutationResponse };
      }
      case EXAM_DRAFT_KIND.questionCreate: {
        const createPayload = payload as CreateQuestionPayload & { clientQuestionId?: string };
        const clientQuestionId = createPayload.clientQuestionId;
        const existingServerId =
          clientQuestionId && ctx.clientQuestionIdToServerId[clientQuestionId];
        if (existingServerId) {
          return {
            outcome: 'acked',
            createIds: { clientQuestionId, questionId: existingServerId },
          };
        }
        const { clientQuestionId: _clientQuestionId, ...questionApiPayload } = createPayload;
        const response = await createExamQuestion(physicalExamId, questionApiPayload);
        const questionId = response.data?.id;
        return {
          outcome: 'acked',
          createIds: {
            clientQuestionId: createPayload.clientQuestionId,
            questionId,
          },
          createdQuestion: response.data,
        };
      }
      case EXAM_DRAFT_KIND.questionPatch: {
        const target = resolveReplayTarget(
          operation.entityId,
          operation.questionIdentity,
          operation.physicalExamId,
          targetContext,
        );
        if (!target.ok) return targetReplayOutcome(target);
        const response = await updateExamQuestion(
          target.entityId,
          sanitizeQuestionPatchPayloadForApi(payload as QuestionPatchPayload),
        );
        return {
          outcome: 'acked',
          patchedQuestion: response.data
            ? { questionId: target.entityId, data: response.data }
            : undefined,
        };
      }
      case EXAM_DRAFT_KIND.questionDelete: {
        if (
          operation.entityId.startsWith('client-q-') &&
          !ctx.clientQuestionIdToServerId[operation.entityId]
        ) {
          return { outcome: 'acked', cancelPendingClientQuestionId: operation.entityId };
        }
        const target = resolveReplayTarget(
          operation.entityId,
          operation.questionIdentity,
          operation.physicalExamId,
          targetContext,
        );
        if (!target.ok) return targetReplayOutcome(target);
        await deleteExamQuestion(target.entityId);
        return { outcome: 'acked', deletedQuestionId: operation.entityId };
      }
      case EXAM_DRAFT_KIND.questionReorder: {
        const mapped = remapQuestionIdList(
          payload as string[],
          ctx.revisionIdMapping,
          ctx.clientQuestionIdToServerId,
        );
        if (!mapped.ok) {
          if (mapped.kind === 'unmapped_client') {
            return { outcome: 'defer' };
          }
          return { outcome: 'conflict', integrityConflict: true };
        }
        await reorderExamQuestions(physicalExamId, mapped.questionIds);
        return { outcome: 'acked', reorderedQuestionIds: payload as string[] };
      }
      case EXAM_DRAFT_KIND.optionCreate: {
        const createPayload = payload as CreateQuestionOptionPayload & {
          questionId: string;
          clientOptionId?: string;
        };
        const existingOptionId =
          createPayload.clientOptionId &&
          ctx.clientOptionIdToServerId[createPayload.clientOptionId];
        if (existingOptionId) {
          return {
            outcome: 'acked',
            createIds: {
              clientOptionId: createPayload.clientOptionId,
              optionId: existingOptionId,
            },
          };
        }
        const questionTarget = resolveReplayTarget(
          createPayload.questionId,
          operation.questionIdentity
            ? {
                ...operation.questionIdentity,
                kind: 'question',
                clientOptionId: undefined,
                sourceOptionId: undefined,
              }
            : undefined,
          operation.physicalExamId,
          targetContext,
        );
        if (!questionTarget.ok) return targetReplayOutcome(questionTarget);
        const {
          questionId: _questionId,
          clientOptionId: _clientOptionId,
          ...optionApiPayload
        } = createPayload;
        const response = await createExamQuestionOption(questionTarget.entityId, optionApiPayload);
        const optionId = response.data?.id;
        return {
          outcome: 'acked',
          createIds: { clientOptionId: createPayload.clientOptionId, optionId },
          createdOption:
            response.data && optionId
              ? { ...response.data, questionId: questionTarget.entityId }
              : undefined,
        };
      }
      case EXAM_DRAFT_KIND.optionPatch: {
        const target = resolveReplayTarget(
          operation.entityId,
          operation.questionIdentity,
          operation.physicalExamId,
          targetContext,
        );
        if (!target.ok) return targetReplayOutcome(target);
        if (
          isClientGeneratedId(target.entityId) ||
          isMappedQuestionServerIdMisusedAsOption(
            target.entityId,
            operation.questionIdentity,
            ctx.clientQuestionIdToServerId,
          )
        ) {
          return { outcome: 'defer' };
        }
        const patchPayload = payload as UpdateQuestionOptionPayload;
        await updateExamQuestionOption(target.entityId, patchPayload);
        const questionId = operation.questionIdentity?.sourceQuestionId ?? '';
        return {
          outcome: 'acked',
          patchedOption: {
            questionId,
            optionId: operation.entityId,
            payload: patchPayload,
          },
        };
      }
      case EXAM_DRAFT_KIND.optionDelete: {
        const clientOptionId = operation.entityId;
        if (
          clientOptionId.startsWith('client-o-') &&
          !ctx.clientOptionIdToServerId[clientOptionId]
        ) {
          return { outcome: 'acked', cancelPendingClientOptionId: clientOptionId };
        }
        const target = resolveReplayTarget(
          operation.entityId,
          operation.questionIdentity,
          operation.physicalExamId,
          targetContext,
        );
        if (!target.ok) return targetReplayOutcome(target);
        await deleteExamQuestionOption(target.entityId);
        const questionId = operation.questionIdentity?.sourceQuestionId ?? '';
        return {
          outcome: 'acked',
          deletedOption: { questionId, optionId: operation.entityId },
        };
      }
      case EXAM_DRAFT_KIND.sectionManage: {
        const sectionPayload = { ...(payload as Parameters<typeof manageExamSection>[1]) };
        const questionRemap = remapSectionManageQuestionId(
          sectionPayload.questionId,
          ctx.revisionIdMapping,
          ctx.clientQuestionIdToServerId,
        );
        if (!questionRemap.ok) {
          if (questionRemap.kind === 'unmapped_client') {
            return { outcome: 'defer' };
          }
          return { outcome: 'conflict', integrityConflict: true };
        }
        if (questionRemap.questionId !== undefined) {
          sectionPayload.questionId = questionRemap.questionId;
        }
        const examMutationResponse = await manageExamSection(physicalExamId, sectionPayload);
        return { outcome: 'acked', examMutationResponse, replaceExamDetail: true };
      }
      default:
        return { outcome: 'conflict', integrityConflict: true };
    }
  } catch (error) {
    if (
      ctx.revisionIdentityIncomplete &&
      typeof error === 'object' &&
      error !== null &&
      'response' in error &&
      (error as { response?: { status?: number } }).response?.status === 404
    ) {
      return { outcome: 'defer' };
    }

    const transport = classifyReplayTransportError(error, {
      revisionIdentityIncomplete: ctx.revisionIdentityIncomplete,
    });
    if (transport.outcome === 'failed') {
      return { outcome: 'failed', failedMessage: transport.message, transportError: error };
    }
    if (transport.outcome === 'conflict') {
      return { outcome: 'conflict', integrityConflict: true, failedMessage: transport.message };
    }
    return { outcome: 'retry', transportError: error };
  }
}