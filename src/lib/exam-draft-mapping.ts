import type { ExamQuestionIdMapping } from './exam-draft-question-identity';

export interface ExamCloneMappingDto {
  liveContentId: string;
  draftContentId: string;
  liveExamId: string;
  draftExamId: string;
  logicalExamId: string;
  questionIdMap: Record<string, string>;
  optionIdMap: Record<string, string>;
  identityComplete?: boolean;
}

export function examCloneMappingToQuestionIdMapping(
  mapping: ExamCloneMappingDto,
): ExamQuestionIdMapping {
  return {
    physicalExamId: mapping.draftExamId,
    bySourceQuestionId: mapping.questionIdMap,
    byClientQuestionId: {},
    bySourceOptionId: mapping.optionIdMap,
    byClientOptionId: {},
  };
}

export function findExamCloneMappingForLogicalExam(
  mappings: ExamCloneMappingDto[],
  logicalExamId: string,
  preferPhysicalExamId?: string,
): ExamCloneMappingDto | null {
  const matches = mappings.filter((entry) => entry.logicalExamId === logicalExamId);
  if (!matches.length) return null;
  if (preferPhysicalExamId) {
    const byDraft = matches.find(
      (entry) =>
        entry.draftExamId === preferPhysicalExamId || entry.liveExamId === preferPhysicalExamId,
    );
    if (byDraft) return byDraft;
  }
  return matches[0] ?? null;
}