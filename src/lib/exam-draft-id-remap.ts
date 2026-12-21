import type { ExamQuestionIdMapping } from './exam-draft-question-identity';

function isClientQuestionId(id: string): boolean {
  return id.startsWith('client-q-');
}

export type RemapQuestionIdListFailure =
  | { ok: false; kind: 'unmapped_client'; reason: string }
  | { ok: false; kind: 'clone_map_required'; reason: string };

export function remapQuestionIdList(
  questionIds: string[],
  mapping: ExamQuestionIdMapping | null,
  clientQuestionIdToServerId: Record<string, string>,
): { ok: true; questionIds: string[] } | RemapQuestionIdListFailure {
  if (!mapping && !Object.keys(clientQuestionIdToServerId).length) {
    return { ok: true, questionIds };
  }

  const remapped: string[] = [];
  for (const id of questionIds) {
    const fromClient = clientQuestionIdToServerId[id];
    if (fromClient) {
      remapped.push(fromClient);
      continue;
    }
    const fromClone = mapping?.bySourceQuestionId[id];
    if (fromClone) {
      remapped.push(fromClone);
      continue;
    }
    const fromClientIdentity = mapping?.byClientQuestionId[id];
    if (fromClientIdentity) {
      remapped.push(fromClientIdentity);
      continue;
    }
    if (isClientQuestionId(id)) {
      return {
        ok: false,
        kind: 'unmapped_client',
        reason: `Client question id ${id} is not mapped to a server id yet`,
      };
    }
    if (mapping) {
      return {
        ok: false,
        kind: 'clone_map_required',
        reason: `Question id ${id} is not present in the revision clone map`,
      };
    }
    remapped.push(id);
  }

  return { ok: true, questionIds: remapped };
}

export function remapSectionManageQuestionId(
  questionId: string | undefined,
  mapping: ExamQuestionIdMapping | null,
  clientQuestionIdToServerId: Record<string, string>,
): { ok: true; questionId?: string } | RemapQuestionIdListFailure {
  if (!questionId) {
    return { ok: true, questionId };
  }
  const list = remapQuestionIdList([questionId], mapping, clientQuestionIdToServerId);
  if (!list.ok) {
    return list;
  }
  return { ok: true, questionId: list.questionIds[0] };
}