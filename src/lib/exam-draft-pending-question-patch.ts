import { EXAM_DRAFT_KIND } from './exam-draft-operation-kinds';
import type { ExamDraftOperation } from './exam-draft-storage';

function questionIdsEquivalent(
  a: string,
  b: string,
  clientQuestionIdToServerId: Record<string, string>,
): boolean {
  if (a === b) return true;
  if (clientQuestionIdToServerId[a] === b) return true;
  if (clientQuestionIdToServerId[b] === a) return true;
  if (
    clientQuestionIdToServerId[a] &&
    clientQuestionIdToServerId[b] &&
    clientQuestionIdToServerId[a] === clientQuestionIdToServerId[b]
  ) {
    return true;
  }
  return false;
}

export function hasNewerPendingQuestionPatch(
  pending: ExamDraftOperation[],
  acked: ExamDraftOperation,
  resolvedQuestionId: string,
  clientQuestionIdToServerId: Record<string, string>,
): boolean {
  return pending.some((operation) => {
    if (operation.id === acked.id) return false;
    if (operation.kind !== EXAM_DRAFT_KIND.questionPatch) return false;
    if (operation.sequence <= acked.sequence) return false;
    return (
      questionIdsEquivalent(operation.entityId, resolvedQuestionId, clientQuestionIdToServerId) ||
      (operation.questionIdentity?.clientQuestionId
        ? questionIdsEquivalent(
            operation.questionIdentity.clientQuestionId,
            resolvedQuestionId,
            clientQuestionIdToServerId,
          )
        : false) ||
      (operation.questionIdentity?.sourceQuestionId
        ? questionIdsEquivalent(
            operation.questionIdentity.sourceQuestionId,
            resolvedQuestionId,
            clientQuestionIdToServerId,
          )
        : false)
    );
  });
}