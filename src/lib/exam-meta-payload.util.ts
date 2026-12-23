import type { UpdateExamPayload } from '@/api/exam.api';
import { toDatetimeLocalValue } from '@/components/ui/date-time-picker';
import type { ExamDetail } from '@/types/exam.types';
import { defaultQuizSettings } from '@/lib/quiz-utils';

/** Stable JSON comparison for debounced exam shell autosave. */
export function examMetaPayloadsEqual(a: UpdateExamPayload, b: UpdateExamPayload): boolean {
  return JSON.stringify(normalizeExamMetaPayload(a)) === JSON.stringify(normalizeExamMetaPayload(b));
}

export function buildExamMetaPayloadFromDetail(exam: ExamDetail): UpdateExamPayload {
  return normalizeExamMetaPayload({
    title: exam.assessment.title.trim() || 'Untitled Exam',
    description: exam.assessment.description ?? undefined,
    instructions: exam.assessment.instructions ?? '',
    passingScore: exam.passingScore,
    maxAttempts: exam.maxAttempts,
    timeLimitMinutes: exam.timeLimitMinutes ?? undefined,
    availableFrom: exam.availableFrom ?? undefined,
    availableTo: exam.availableTo ?? undefined,
    settings: exam.assessment.settings ?? defaultQuizSettings(),
    isPublished: exam.assessment.content.isPublished,
  });
}

export function applyRestoredExamMetaToForm(
  meta: UpdateExamPayload,
  apply: {
    setTitle: (value: string) => void;
    setDescription: (value: string) => void;
    setInstructions: (value: string) => void;
    setPassingScore: (value: number) => void;
    setMaxAttempts: (value: number) => void;
    setTimeLimitMinutes: (value: string) => void;
    setAvailableFrom: (value: string) => void;
    setAvailableTo: (value: string) => void;
    setSettings: (value: ReturnType<typeof defaultQuizSettings>) => void;
    setIsPublished: (value: boolean) => void;
  },
): void {
  const normalized = normalizeExamMetaPayload(meta);
  apply.setTitle(normalized.title ?? 'Untitled Exam');
  apply.setDescription(normalized.description ?? '');
  apply.setInstructions(normalized.instructions ?? '');
  if (normalized.passingScore !== undefined) apply.setPassingScore(normalized.passingScore);
  if (normalized.maxAttempts !== undefined) apply.setMaxAttempts(normalized.maxAttempts);
  apply.setTimeLimitMinutes(
    normalized.timeLimitMinutes ? String(normalized.timeLimitMinutes) : '',
  );
  apply.setAvailableFrom(toDatetimeLocalValue(normalized.availableFrom));
  apply.setAvailableTo(toDatetimeLocalValue(normalized.availableTo));
  apply.setSettings({ ...defaultQuizSettings(), ...(normalized.settings ?? {}) });
  if (normalized.isPublished !== undefined) apply.setIsPublished(normalized.isPublished);
}

function normalizeExamMetaPayload(payload: UpdateExamPayload): UpdateExamPayload {
  return {
    title: payload.title?.trim() || 'Untitled Exam',
    description: payload.description?.trim() || undefined,
    instructions: payload.instructions?.trim() ?? '',
    passingScore: payload.passingScore,
    maxAttempts: payload.maxAttempts,
    timeLimitMinutes: payload.timeLimitMinutes ?? null,
    availableFrom: payload.availableFrom ?? null,
    availableTo: payload.availableTo ?? null,
    settings: payload.settings ?? defaultQuizSettings(),
    isPublished: payload.isPublished,
  };
}