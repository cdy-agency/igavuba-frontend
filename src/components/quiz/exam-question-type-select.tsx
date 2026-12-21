'use client';

import { QuestionType } from '@/types/question';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { questionTypeLabel } from '@/utils/question-utils';

const EXAM_QUESTION_TYPES: QuestionType[] = [
  QuestionType.SINGLE_CHOICE,
  QuestionType.MULTIPLE_CHOICE,
  QuestionType.TRUE_FALSE,
  QuestionType.MATCHING,
  QuestionType.FILL_BLANKS,
  QuestionType.SHORT_TEXT,
  QuestionType.ESSAY,
  QuestionType.NUMERIC,
  QuestionType.FILE_UPLOAD,
];

export function ExamQuestionTypeSelect({
  value,
  onValueChange,
  disabled,
  className,
  allowManualTypes = true,
  allowEssayTypes,
  allowFileUploadTypes,
}: {
  value: QuestionType;
  onValueChange: (type: QuestionType) => void;
  disabled?: boolean;
  className?: string;
  /** When false, hides manual-graded types unless overridden below (quiz builder default). */
  allowManualTypes?: boolean;
  /** Essay / long-form (manual grading). Defaults to `allowManualTypes`. */
  allowEssayTypes?: boolean;
  /** File upload (manual grading). Defaults to `allowManualTypes`. */
  allowFileUploadTypes?: boolean;
}) {
  const essayAllowed = allowEssayTypes ?? allowManualTypes;
  const fileUploadAllowed = allowFileUploadTypes ?? allowManualTypes;

  const types = EXAM_QUESTION_TYPES.filter((type) => {
    if (type === QuestionType.ESSAY && !essayAllowed) return false;
    if (type === QuestionType.FILE_UPLOAD && !fileUploadAllowed) return false;
    return true;
  });

  return (
    <Select value={value} onValueChange={(v) => onValueChange(v as QuestionType)} disabled={disabled}>
      <SelectTrigger className={className ?? 'h-8 w-[180px] border-border/70 text-xs shadow-none'}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {types.map((type) => (
          <SelectItem key={type} value={type}>
            {questionTypeLabel(type)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}