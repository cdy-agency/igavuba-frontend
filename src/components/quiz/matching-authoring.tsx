'use client';

import { ArrowLeftRight, Plus, Trash2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import type { MatchingQuestionConfig } from '@/types/question-config';
import { createEmptyMatchingPair } from '@/utils/question-utils';
import { cn } from '@/lib/utils';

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
    <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
      <Checkbox checked={checked} disabled={disabled} onCheckedChange={(v) => onChange(v === true)} />
      Allow partial credit
    </label>
  );
}

export function MatchingAuthoring({
  config,
  allowPartialCredit,
  disabled,
  onConfigChange,
  onAllowPartialCreditChange,
}: {
  config: Record<string, unknown> | undefined;
  allowPartialCredit: boolean;
  disabled?: boolean;
  onConfigChange: (config: Record<string, unknown>) => void;
  onAllowPartialCreditChange: (value: boolean) => void;
}) {
  const parsed = (config as MatchingQuestionConfig | undefined) ?? { pairs: [] };
  const pairs = parsed.pairs?.length ? parsed.pairs : [createEmptyMatchingPair(1)];

  const updatePairs = (nextPairs: typeof pairs) => {
    onConfigChange({ pairs: nextPairs });
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2.5">
        {pairs.map((pair, index) => (
          <div key={pair.id} className="group flex items-center gap-2 sm:gap-3">
            <input
              type="text"
              value={pair.leftText}
              disabled={disabled}
              placeholder={`Left item ${index + 1}`}
              onChange={(event) => {
                const next = [...pairs];
                next[index] = { ...pair, leftText: event.target.value };
                updatePairs(next);
              }}
              className={cn(
                'min-h-10 min-w-0 flex-1 rounded-lg border-0 bg-muted/40 px-3 py-2 text-sm text-foreground shadow-none outline-none',
                'placeholder:text-muted-foreground/50 focus:bg-muted/55 focus:ring-2 focus:ring-primary/15 disabled:opacity-60',
              )}
            />

            <ArrowLeftRight
              className="h-4 w-4 shrink-0 text-muted-foreground/55"
              aria-hidden
            />

            <input
              type="text"
              value={pair.rightText}
              disabled={disabled}
              placeholder={`Right item ${index + 1}`}
              onChange={(event) => {
                const next = [...pairs];
                next[index] = { ...pair, rightText: event.target.value };
                updatePairs(next);
              }}
              className={cn(
                'min-h-10 min-w-0 flex-1 border-0 border-b border-transparent bg-transparent px-1 py-2 text-sm text-foreground shadow-none outline-none',
                'placeholder:text-muted-foreground/50 focus:border-primary/35 disabled:opacity-60',
              )}
            />

            <button
              type="button"
              disabled={disabled || pairs.length <= 1}
              aria-label={`Remove pair ${index + 1}`}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground/35 opacity-0 transition-opacity hover:bg-muted hover:text-destructive group-hover:opacity-100 disabled:invisible"
              onClick={() => updatePairs(pairs.filter((_, i) => i !== index))}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        disabled={disabled}
        className="inline-flex items-center gap-1.5 px-1 py-1 text-[13px] font-medium text-primary hover:underline disabled:opacity-50"
        onClick={() => updatePairs([...pairs, createEmptyMatchingPair(pairs.length + 1)])}
      >
        <Plus className="h-3.5 w-3.5" />
        Add pair
      </button>

      <PartialCreditToggle
        checked={allowPartialCredit}
        disabled={disabled}
        onChange={onAllowPartialCreditChange}
      />
    </div>
  );
}