'use client';

import { Input } from '@/components/ui/input';

export function ShortTextQuestion({
  value,
  onChange,
  maxLength,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1">
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        maxLength={maxLength}
        placeholder="Your answer"
        className="h-14 rounded-md border-slate-200 bg-white px-4 text-base focus-visible:ring-blue-500/30"
      />
      {maxLength ? (
        <p className="text-xs text-muted-foreground">
          {value.length}/{maxLength} characters
        </p>
      ) : null}
    </div>
  );
}
