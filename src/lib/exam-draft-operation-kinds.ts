/** Pending operation kinds for instructor exam builder replay. */
export const EXAM_DRAFT_KIND = {
  examPatch: 'exam.patch',
  questionCreate: 'question.create',
  questionPatch: 'question.patch',
  questionDelete: 'question.delete',
  questionReorder: 'question.reorder',
  optionCreate: 'option.create',
  optionPatch: 'option.patch',
  optionDelete: 'option.delete',
  sectionManage: 'section.manage',
} as const;

export type ExamDraftKind = (typeof EXAM_DRAFT_KIND)[keyof typeof EXAM_DRAFT_KIND];

const TEXT_DEBOUNCE_KINDS = new Set<ExamDraftKind>([
  EXAM_DRAFT_KIND.examPatch,
  EXAM_DRAFT_KIND.questionPatch,
  EXAM_DRAFT_KIND.optionPatch,
]);

export function isTextDebouncedDraftKind(kind: ExamDraftKind): boolean {
  return TEXT_DEBOUNCE_KINDS.has(kind);
}