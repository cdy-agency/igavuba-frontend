'use client';

import { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';

type MatchItem = { id: string; text: string };

export function MatchingQuestion({
  leftItems,
  rightItems,
  value,
  onChange,
  disabled,
}: {
  leftItems: MatchItem[];
  rightItems: MatchItem[];
  value: Record<string, string>;
  onChange: (value: Record<string, string>) => void;
  disabled?: boolean;
}) {
  const [activeLeftId, setActiveLeftId] = useState<string | null>(null);
  const rightById = useMemo(
    () => new Map(rightItems.map((item) => [item.id, item])),
    [rightItems],
  );

  const handleRightTap = (rightId: string) => {
    if (!activeLeftId || disabled) return;
    onChange({ ...value, [activeLeftId]: rightId });
    setActiveLeftId(null);
  };

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="min-w-0 space-y-2.5">
      <p className="text-xs font-semibold uppercase text-slate-500">Terms</p>
      <ul className="space-y-2">
        {leftItems.map((left) => {
          const matchedRightId = value[left.id];
          const matched = matchedRightId ? rightById.get(matchedRightId) : null;
          return (
            <li key={left.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => setActiveLeftId(left.id)}
                className={cn(
                  'min-h-[4rem] w-full rounded-md border bg-white px-4 py-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40',
                  activeLeftId === left.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-200 hover:border-blue-300',
                )}
              >
                <span className="font-medium">{left.text}</span>
                {matched ? (
                  <span className="mt-1 block text-xs text-muted-foreground">
                    Matched: {matched.text}
                  </span>
                ) : (
                  <span className="mt-1 block text-xs text-muted-foreground">Tap to match</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      </div>
      <div className="min-w-0 space-y-2.5">
      <p className="text-xs font-semibold uppercase text-slate-500">Matches</p>
      <ul className="space-y-2">
        {rightItems.map((right) => (
          <li key={right.id}>
            <button
              type="button"
              disabled={disabled || !activeLeftId}
              onClick={() => handleRightTap(right.id)}
              className={cn(
                'min-h-[4rem] w-full rounded-md border bg-white px-4 py-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40',
                activeLeftId
                  ? 'border-slate-200 hover:border-blue-500 hover:bg-blue-50'
                  : 'border-slate-200 opacity-80',
              )}
            >
              {right.text}
            </button>
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
