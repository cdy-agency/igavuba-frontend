'use client';

import { Input } from '@/components/ui/input';

export function NumericQuestion({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <Input
      type="number"
      step="any"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      placeholder="Enter a number"
      className="h-14 max-w-xs rounded-md border-slate-200 bg-white px-4 text-base focus-visible:ring-blue-500/30"
    />
  );
}
