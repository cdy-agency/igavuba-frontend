'use client';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { QuestionType } from '@/types/question';
import type {
  FileUploadQuestionConfig,
  NumericQuestionConfig,
  ShortTextQuestionConfig,
} from '@/types/question-config';
import {
  FillBlanksAuthoring,
  type FillBlankPersistPayload,
} from '@/components/quiz/fill-blanks-authoring';
import { MatchingAuthoring } from '@/components/quiz/matching-authoring';
import { isLongTextType, isOptionBasedType } from '@/utils/question-utils';

export function QuestionConfigAuthoring({
  type,
  title,
  config,
  allowPartialCredit,
  onConfigChange,
  onAllowPartialCreditChange,
  onTitleChange,
  onTitleBlur,
  onPersistFillBlank,
  disabled,
}: {
  type: QuestionType;
  title: string;
  config: Record<string, unknown> | undefined;
  allowPartialCredit: boolean;
  onConfigChange: (config: Record<string, unknown>) => void;
  onAllowPartialCreditChange: (value: boolean) => void;
  onTitleChange?: (title: string) => void;
  onTitleBlur?: () => void;
  onPersistFillBlank?: (payload: FillBlankPersistPayload) => void | Promise<void>;
  disabled?: boolean;
}) {
  if (isOptionBasedType(type)) {
    return null;
  }

  if (isLongTextType(type)) {
    return (
      <p className="text-xs text-muted-foreground">
        Learners use the rich-text editor. Grade manually after submission.
      </p>
    );
  }

  if (type === QuestionType.MATCHING) {
    return (
      <MatchingAuthoring
        config={config}
        allowPartialCredit={allowPartialCredit}
        disabled={disabled}
        onConfigChange={onConfigChange}
        onAllowPartialCreditChange={onAllowPartialCreditChange}
      />
    );
  }

  if (type === QuestionType.FILL_BLANKS) {
    if (!onTitleChange) {
      return (
        <p className="text-xs text-destructive">
          Fill-in-the-blanks editor is misconfigured (missing title handler).
        </p>
      );
    }

    return (
      <FillBlanksAuthoring
        title={title}
        config={config}
        allowPartialCredit={allowPartialCredit}
        disabled={disabled}
        onTitleChange={onTitleChange}
        onTitleBlur={onTitleBlur}
        onConfigChange={onConfigChange}
        onAllowPartialCreditChange={onAllowPartialCreditChange}
        onPersistFillBlank={onPersistFillBlank}
      />
    );
  }

  if (type === QuestionType.SHORT_TEXT) {
    const parsed = (config as ShortTextQuestionConfig | undefined) ?? { acceptedAnswers: [''] };
    return (
      <div className="space-y-3">
        <Label className="text-xs font-semibold uppercase text-muted-foreground">Accepted answers</Label>
        <Textarea
          value={(parsed.acceptedAnswers ?? []).join('\n')}
          disabled={disabled}
          rows={3}
          placeholder="One answer per line"
          onChange={(e) =>
            onConfigChange({
              ...parsed,
              acceptedAnswers: e.target.value
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean),
            })
          }
        />
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={parsed.caseSensitive === true}
            disabled={disabled}
            onCheckedChange={(checked) =>
              onConfigChange({ ...parsed, caseSensitive: checked === true })
            }
          />
          Case sensitive
        </label>
        <div>
          <Label className="text-sm">Max length (optional)</Label>
          <Input
            type="number"
            min={1}
            disabled={disabled}
            value={parsed.maxLength ?? ''}
            onChange={(e) =>
              onConfigChange({
                ...parsed,
                maxLength: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          />
        </div>
      </div>
    );
  }

  if (type === QuestionType.NUMERIC) {
    const parsed = (config as NumericQuestionConfig | undefined) ?? {
      correctValue: 0,
      tolerance: 0,
      toleranceType: 'ABSOLUTE',
    };
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="text-sm">Correct value</Label>
          <Input
            type="number"
            step="any"
            disabled={disabled}
            value={parsed.correctValue}
            onChange={(e) =>
              onConfigChange({
                ...parsed,
                correctValue: Number(e.target.value),
                toleranceType: 'ABSOLUTE',
              })
            }
          />
        </div>
        <div>
          <Label className="text-sm">Tolerance (±)</Label>
          <Input
            type="number"
            step="any"
            min={0}
            disabled={disabled}
            value={parsed.tolerance}
            onChange={(e) =>
              onConfigChange({
                ...parsed,
                tolerance: Number(e.target.value),
                toleranceType: 'ABSOLUTE',
              })
            }
          />
        </div>
      </div>
    );
  }

  if (type === QuestionType.FILE_UPLOAD) {
    const parsed = (config as FileUploadQuestionConfig | undefined) ?? {
      maxFiles: 1,
      maxSizeBytes: 10 * 1024 * 1024,
    };
    return (
      <div className="space-y-3">
        <Textarea
          value={parsed.instructions ?? ''}
          disabled={disabled}
          rows={2}
          placeholder="Instructions for learners (optional)"
          onChange={(e) => onConfigChange({ ...parsed, instructions: e.target.value })}
        />
        <Input
          value={(parsed.acceptedExtensions ?? []).join(', ')}
          disabled={disabled}
          placeholder="Extensions e.g. pdf, docx"
          onChange={(e) =>
            onConfigChange({
              ...parsed,
              acceptedExtensions: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label className="text-sm">Max files</Label>
            <Input
              type="number"
              min={1}
              disabled={disabled}
              value={parsed.maxFiles ?? 1}
              onChange={(e) =>
                onConfigChange({ ...parsed, maxFiles: Number(e.target.value) || 1 })
              }
            />
          </div>
          <div>
            <Label className="text-sm">Max size (MB)</Label>
            <Input
              type="number"
              min={1}
              disabled={disabled}
              value={Math.round((parsed.maxSizeBytes ?? 10485760) / (1024 * 1024))}
              onChange={(e) =>
                onConfigChange({
                  ...parsed,
                  maxSizeBytes: (Number(e.target.value) || 10) * 1024 * 1024,
                })
              }
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Submissions require manual grading.</p>
      </div>
    );
  }

  return null;
}

function PartialCreditToggle({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <Checkbox checked={checked} disabled={disabled} onCheckedChange={(v) => onChange(v === true)} />
      Allow partial credit
    </label>
  );
}