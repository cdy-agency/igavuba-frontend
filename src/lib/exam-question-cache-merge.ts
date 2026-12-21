import type { Question, QuestionOption, UpdateQuestionPayload } from '@/types/question';

function remapOptionsQuestionId(options: QuestionOption[], questionId: string): QuestionOption[] {
  return options.map((option) => ({ ...option, questionId }));
}

/**
 * When promoting an optimistic question to its server row, keep instructor-facing
 * fields from the local cache row (may include unsynced typing).
 */
export function mergeQuestionPreservingLocalEdits(local: Question, server: Question): Question {
  const localOptions = local.options ?? [];
  const serverOptions = server.options ?? [];
  const options =
    localOptions.length > 0
      ? remapOptionsQuestionId(localOptions, server.id)
      : serverOptions;

  return {
    ...server,
    id: server.id,
    examSectionId: local.examSectionId ?? server.examSectionId,
    order: local.order ?? server.order,
    title: local.title,
    instructions: local.instructions ?? server.instructions,
    explanation: local.explanation ?? server.explanation,
    points: local.points ?? server.points,
    type: local.type ?? server.type,
    allowPartialCredit: local.allowPartialCredit ?? server.allowPartialCredit,
    config: local.config ?? server.config,
    options,
  };
}

/**
 * Applies a successful patch acknowledgement without clobbering fields that were
 * not part of the acknowledged payload (and may have been edited locally since).
 */
export function mergeQuestionAfterPatchAck(
  cached: Question,
  server: Question,
  ackPayload: UpdateQuestionPayload,
): Question {
  const next: Question = { ...cached, id: cached.id, options: [...cached.options] };

  if (ackPayload.title !== undefined) {
    next.title = server.title;
  }
  if (ackPayload.instructions !== undefined) {
    next.instructions = server.instructions;
  }
  if (ackPayload.explanation !== undefined) {
    next.explanation = server.explanation;
  }
  if (ackPayload.points !== undefined) {
    next.points = server.points;
  }
  if (ackPayload.type !== undefined) {
    next.type = server.type;
    if (server.options?.length) {
      next.options = server.options;
    }
  }
  if (ackPayload.allowPartialCredit !== undefined) {
    next.allowPartialCredit = server.allowPartialCredit;
  }
  if (ackPayload.config !== undefined) {
    next.config = server.config;
  }
  if (ackPayload.order !== undefined) {
    next.order = server.order;
  }

  return next;
}

export function reconcileOrderedQuestionsAfterIdPromotion(
  previous: Question[],
  serverQuestions: Question[],
  clientQuestionIdToServerId: Record<string, string>,
): Question[] {
  const serverById = new Map(serverQuestions.map((question) => [question.id, question]));
  const consumedServerIds = new Set<string>();
  const merged: Question[] = [];

  for (const local of previous) {
    const promotedId = clientQuestionIdToServerId[local.id];
    if (promotedId && serverById.has(promotedId)) {
      const server = serverById.get(promotedId)!;
      merged.push(mergeQuestionPreservingLocalEdits(local, server));
      consumedServerIds.add(promotedId);
      continue;
    }
    if (serverById.has(local.id)) {
      const server = serverById.get(local.id)!;
      merged.push(mergeQuestionPreservingLocalEdits(local, server));
      consumedServerIds.add(local.id);
    }
  }

  for (const server of serverQuestions) {
    if (!consumedServerIds.has(server.id)) {
      merged.push(server);
    }
  }

  return merged.sort((a, b) => a.order - b.order);
}