const serverQuestionIdToEditorKey = new Map<string, string>();

/** Registers the stable React editor key for an optimistic client question id. */
export function registerClientQuestionEditorKey(clientQuestionId: string): string {
  return clientQuestionId;
}

/** Links a server question id to the stable editor key after create acknowledgement. */
export function linkServerQuestionToEditorKey(
  clientQuestionId: string,
  serverQuestionId: string,
): void {
  serverQuestionIdToEditorKey.set(serverQuestionId, clientQuestionId);
}

/** Stable key for question editor components across client → server id promotion. */
export function getQuestionEditorKey(questionId: string): string {
  return serverQuestionIdToEditorKey.get(questionId) ?? questionId;
}

export function clearQuestionEditorKeyRegistryForTests(): void {
  serverQuestionIdToEditorKey.clear();
}