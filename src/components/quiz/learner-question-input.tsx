'use client';

import { QuestionType } from '@/types/question';
import type { LearnerAnswerState, LearnerQuizQuestion } from '@/types/quiz-attempt';
import { isLongTextType, isOptionBasedType } from '@/utils/question-utils';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { FillBlanksQuestion } from './questions/fill-blanks-question';
import { FileUploadQuestion } from './questions/file-upload-question';
import { LongTextQuestion } from './questions/long-text-question';
import { MatchingQuestion } from './questions/matching-question';
import { NumericQuestion } from './questions/numeric-question';
import { ShortTextQuestion } from './questions/short-text-question';
import type { FileUploadAnswerFile } from '@/types/question-config';

function OptionControl({
  question,
  optionId,
  index,
  checked,
  onToggle,
  disabled,
}: {
  question: LearnerQuizQuestion;
  optionId: string;
  index: number;
  checked: boolean;
  onToggle: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const option = question.options.find((entry) => entry.id === optionId);
  if (!option) return null;
  const isMultiple = question.type === QuestionType.MULTIPLE_CHOICE;

  return (
    <label
      className={cn(
        'group flex min-h-[4rem] cursor-pointer items-center gap-4 rounded-md border px-4 py-3 transition-colors focus-within:ring-2 focus-within:ring-blue-500/30',
        checked ? 'border-blue-500 bg-blue-50/70' : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <span aria-hidden className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded text-xs font-semibold', checked ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500')}>
        {String.fromCharCode(65 + index)}
      </span>
      <span className="min-w-0 flex-1 text-[15px] leading-relaxed text-slate-800">{option.text}</span>
      {isMultiple ? (
        <Checkbox checked={checked} onCheckedChange={(value) => onToggle(value === true)} disabled={disabled} />
      ) : (
        <input
          type="radio"
          name={`question-${question.id}`}
          checked={checked}
          onChange={() => onToggle(true)}
          disabled={disabled}
          className="h-4 w-4 shrink-0 accent-primary"
        />
      )}
    </label>
  );
}

export function LearnerQuestionInput({
  question,
  state,
  onStateChange,
  disabled,
}: {
  question: LearnerQuizQuestion;
  state: LearnerAnswerState;
  onStateChange: (next: LearnerAnswerState) => void;
  disabled?: boolean;
}) {
  if (isOptionBasedType(question.type)) {
    const selected = state.optionIds[question.id] ?? [];
    return (
      <div className="space-y-2">
        {question.options.map((option, index) => (
          <OptionControl
            key={option.id}
            question={question}
            optionId={option.id}
            index={index}
            checked={selected.includes(option.id)}
            onToggle={(checked) => {
              const existing = state.optionIds[question.id] ?? [];
              const nextIds =
                question.type === QuestionType.MULTIPLE_CHOICE
                  ? checked
                    ? Array.from(new Set([...existing, option.id]))
                    : existing.filter((id) => id !== option.id)
                  : checked
                    ? [option.id]
                    : [];
              onStateChange({
                ...state,
                optionIds: { ...state.optionIds, [question.id]: nextIds },
              });
            }}
            disabled={disabled}
          />
        ))}
      </div>
    );
  }

  if (isLongTextType(question.type)) {
    return (
      <LongTextQuestion
        value={state.textAnswers[question.id] ?? ''}
        onChange={(value) =>
          onStateChange({
            ...state,
            textAnswers: { ...state.textAnswers, [question.id]: value },
          })
        }
        disabled={disabled}
      />
    );
  }

  if (question.type === QuestionType.SHORT_TEXT) {
    return (
      <ShortTextQuestion
        value={String(state.textResponses[question.id] ?? '')}
        maxLength={question.shortText?.maxLength}
        onChange={(value) =>
          onStateChange({
            ...state,
            textResponses: { ...state.textResponses, [question.id]: value },
          })
        }
        disabled={disabled}
      />
    );
  }

  if (question.type === QuestionType.NUMERIC) {
    return (
      <NumericQuestion
        value={String(state.textResponses[question.id] ?? '')}
        onChange={(value) =>
          onStateChange({
            ...state,
            textResponses: { ...state.textResponses, [question.id]: value },
          })
        }
        disabled={disabled}
      />
    );
  }

  if (question.type === QuestionType.MATCHING && question.matching) {
    return (
      <MatchingQuestion
        leftItems={question.matching.leftItems}
        rightItems={question.matching.rightItems}
        value={(state.textResponses[question.id] as Record<string, string>) ?? {}}
        onChange={(value) =>
          onStateChange({
            ...state,
            textResponses: { ...state.textResponses, [question.id]: value },
          })
        }
        disabled={disabled}
      />
    );
  }

  if (question.type === QuestionType.FILL_BLANKS && question.fillBlanks) {
    const values = (state.textResponses[question.id] as string[]) ?? [];
    return (
      <FillBlanksQuestion
        title={question.title}
        blanks={question.fillBlanks.blanks}
        values={values}
        onChange={(next) =>
          onStateChange({
            ...state,
            textResponses: { ...state.textResponses, [question.id]: next },
          })
        }
        disabled={disabled}
      />
    );
  }

  if (question.type === QuestionType.FILE_UPLOAD && question.fileUpload) {
    return (
      <FileUploadQuestion
        value={(state.textResponses[question.id] as FileUploadAnswerFile[]) ?? []}
        maxFiles={question.fileUpload.maxFiles}
        maxSizeBytes={question.fileUpload.maxSizeBytes}
        acceptedExtensions={question.fileUpload.acceptedExtensions}
        onChange={(files) =>
          onStateChange({
            ...state,
            textResponses: { ...state.textResponses, [question.id]: files },
          })
        }
        disabled={disabled}
      />
    );
  }

  return null;
}

export function isLearnerQuestionAnswered(
  question: LearnerQuizQuestion,
  state: LearnerAnswerState,
): boolean {
  if (isOptionBasedType(question.type)) {
    return (state.optionIds[question.id]?.length ?? 0) > 0;
  }
  if (isLongTextType(question.type)) {
    const html = state.textAnswers[question.id] ?? '';
    return html.replace(/<[^>]+>/g, '').trim().length > 0;
  }
  if (question.type === QuestionType.FILE_UPLOAD) {
    const files = state.textResponses[question.id];
    return Array.isArray(files) && files.length > 0;
  }
  if (question.type === QuestionType.MATCHING && question.matching) {
    const map = (state.textResponses[question.id] as Record<string, string>) ?? {};
    return question.matching.leftItems.every((item) => Boolean(map[item.id]));
  }
  if (question.type === QuestionType.FILL_BLANKS && question.fillBlanks) {
    const values = (state.textResponses[question.id] as string[]) ?? [];
    return question.fillBlanks.blanks.every((_, index) => (values[index] ?? '').trim().length > 0);
  }
  const response = state.textResponses[question.id];
  if (typeof response === 'string') return response.trim().length > 0;
  return response !== undefined && response !== null && response !== '';
}
