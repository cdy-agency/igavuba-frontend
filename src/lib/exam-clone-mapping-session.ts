import type { ExamCloneMappingDto } from '@/lib/exam-draft-mapping';

const KEY_PREFIX = 'exam-clone-mappings:';

export function stashExamCloneMappings(courseId: string, mappings: ExamCloneMappingDto[]) {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(`${KEY_PREFIX}${courseId}`, JSON.stringify(mappings));
  } catch {
    // Best effort only.
  }
}

export function readStashedExamCloneMappings(courseId: string): ExamCloneMappingDto[] {
  if (typeof sessionStorage === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(`${KEY_PREFIX}${courseId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ExamCloneMappingDto[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}