'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { FillBlankConfig, FillBlanksQuestionConfig } from '@/types/question-config';
import {
  buildFillBlankTitleFromSegments,
  countBlankMarkers,
  createEmptyFillBlank,
  parseFillBlankTitleToSegments,
  type FillBlankTitleSegment,
} from '@/utils/question-utils';
import { cn } from '@/lib/utils';

function syncBlanksToMarkerCount(
  blanks: FillBlankConfig[],
  markerCount: number,
): FillBlankConfig[] {
  if (markerCount <= 0) {
    return blanks.length ? blanks : [createEmptyFillBlank(0)];
  }
  return Array.from({ length: markerCount }, (_, index) => {
    const existing = blanks[index];
    return existing
      ? { ...existing, position: index }
      : createEmptyFillBlank(index);
  });
}

function InlineSentenceText({
  value,
  disabled,
  placeholder,
  onChange,
}: {
  value: string;
  disabled?: boolean;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const widthCh = Math.max(3, (value || placeholder || '').length + 1);

  return (
    <input
      type="text"
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className="m-0 inline-block min-w-[3ch] border-0 border-b border-transparent bg-transparent p-0 text-[15px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/45 focus:border-primary/35 disabled:opacity-60"
      style={{ width: `${widthCh}ch` }}
    />
  );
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
    <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
      <Checkbox checked={checked} disabled={disabled} onCheckedChange={(v) => onChange(v === true)} />
      Allow partial credit
    </label>
  );
}

export type FillBlankPersistPayload = {
  title: string;
  config: Record<string, unknown>;
  allowPartialCredit?: boolean;
};

export function FillBlanksAuthoring({
  title,
  config,
  allowPartialCredit,
  disabled,
  onTitleChange,
  onTitleBlur,
  onConfigChange,
  onAllowPartialCreditChange,
  onPersistFillBlank,
}: {
  title: string;
  config: Record<string, unknown> | undefined;
  allowPartialCredit: boolean;
  disabled?: boolean;
  onTitleChange: (title: string) => void;
  onTitleBlur?: () => void;
  onConfigChange: (config: Record<string, unknown>) => void;
  onAllowPartialCreditChange: (value: boolean) => void;
  onPersistFillBlank?: (payload: FillBlankPersistPayload) => void | Promise<void>;
}) {
  const parsedConfig = (config as FillBlanksQuestionConfig | undefined) ?? { blanks: [] };
  const markerCount = countBlankMarkers(title);

  const [segments, setSegments] = useState<FillBlankTitleSegment[]>(() =>
    parseFillBlankTitleToSegments(title),
  );

  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPersistRef = useRef<FillBlankPersistPayload | null>(null);
  const persistHandlerRef = useRef(onPersistFillBlank);
  persistHandlerRef.current = onPersistFillBlank;

  useEffect(() => {
    setSegments(parseFillBlankTitleToSegments(title));
  }, [title]);

  useEffect(() => {
    return () => {
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
      if (pendingPersistRef.current) {
        void persistHandlerRef.current?.(pendingPersistRef.current);
        pendingPersistRef.current = null;
      }
    };
  }, []);

  const schedulePersist = useCallback(
    (
      nextTitle: string,
      nextConfig: Record<string, unknown>,
      nextAllowPartialCredit = allowPartialCredit,
    ) => {
      onTitleChange(nextTitle);
      onConfigChange(nextConfig);
      if (nextAllowPartialCredit !== allowPartialCredit) {
        onAllowPartialCreditChange(nextAllowPartialCredit);
      }

      if (!persistHandlerRef.current) return;

      pendingPersistRef.current = {
        title: nextTitle,
        config: nextConfig,
        allowPartialCredit: nextAllowPartialCredit,
      };
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
      persistTimerRef.current = setTimeout(() => {
        persistTimerRef.current = null;
        const pending = pendingPersistRef.current;
        pendingPersistRef.current = null;
        if (pending) void persistHandlerRef.current?.(pending);
      }, 450);
    },
    [
      allowPartialCredit,
      onAllowPartialCreditChange,
      onConfigChange,
      onTitleChange,
    ],
  );

  const blanks = useMemo(() => {
    const source = parsedConfig.blanks?.length ? [...parsedConfig.blanks] : [createEmptyFillBlank(0)];
    return syncBlanksToMarkerCount(source, markerCount);
  }, [parsedConfig.blanks, markerCount]);

  const blankNumberBySegmentId = useMemo(() => {
    const map = new Map<string, number>();
    let counter = 0;
    for (const segment of segments) {
      if (segment.type === 'blank') {
        counter += 1;
        map.set(segment.id, counter);
      }
    }
    return map;
  }, [segments]);

  const applySegments = useCallback(
    (next: FillBlankTitleSegment[]) => {
      setSegments(next);
      const nextTitle = buildFillBlankTitleFromSegments(next);
      const nextMarkerCount = countBlankMarkers(nextTitle);
      const nextConfig =
        nextMarkerCount > 0
          ? { blanks: syncBlanksToMarkerCount(blanks, nextMarkerCount) }
          : { blanks: blanks.length ? blanks : [createEmptyFillBlank(0)] };
      schedulePersist(nextTitle, nextConfig);
    },
    [blanks, schedulePersist],
  );

  const updateBlanksConfig = useCallback(
    (nextBlanks: FillBlankConfig[]) => {
      const nextTitle = buildFillBlankTitleFromSegments(segments);
      schedulePersist(nextTitle, { blanks: nextBlanks });
    },
    [schedulePersist, segments],
  );

  const nextBlankSegmentId = (segmentList: FillBlankTitleSegment[]) =>
    `blank-${segmentList.filter((segment) => segment.type === 'blank').length}`;

  const flushPersist = useCallback(() => {
    if (!persistHandlerRef.current) {
      onTitleBlur?.();
      return;
    }
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
    }
    const pending = pendingPersistRef.current;
    pendingPersistRef.current = null;
    if (pending) void persistHandlerRef.current(pending);
  }, [onTitleBlur]);

  const addBlank = () => {
    const next = [...segments];
    const last = next[next.length - 1];
    if (!last || last.type === 'blank') {
      next.push({ type: 'text', value: '' });
    }
    next.push({ type: 'blank', id: nextBlankSegmentId(next) });
    next.push({ type: 'text', value: '' });
    applySegments(next);
  };

  const hasOnlyEmptyText =
    segments.length === 1 && segments[0].type === 'text' && !segments[0].value.trim();

  return (
    <div className="space-y-4" onBlur={flushPersist}>
      <div className="rounded-lg border border-border/60 bg-muted/20 px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-x-1 gap-y-2 leading-relaxed">
          {segments.map((segment, index) => {
            if (segment.type === 'text') {
              const isFirst = index === 0;
              return (
                <InlineSentenceText
                  key={`text-${index}`}
                  value={segment.value}
                  disabled={disabled}
                  placeholder={
                    isFirst && hasOnlyEmptyText && markerCount === 0
                      ? 'Write your sentence here…'
                      : undefined
                  }
                  onChange={(nextValue) => {
                    const next = [...segments];
                    next[index] = { type: 'text', value: nextValue };
                    applySegments(next);
                  }}
                />
              );
            }

            const blankNumber = blankNumberBySegmentId.get(segment.id) ?? 0;

            return (
              <span
                key={segment.id}
                className="inline-flex items-center gap-1.5 align-middle"
              >
                <span
                  className={cn(
                    'inline-flex h-7 min-w-[4.5rem] items-center justify-center rounded-md border border-dashed border-primary/35 bg-background px-2 text-[11px] font-medium text-muted-foreground shadow-sm',
                  )}
                  title={`Blank ${blankNumber}`}
                >
                  Blank {blankNumber}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/40 transition-colors hover:bg-muted hover:text-destructive"
                  aria-label={`Remove blank ${blankNumber}`}
                  onClick={() => applySegments(segments.filter((_, i) => i !== index))}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/40 pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            className="h-8 gap-1 border-dashed px-2.5 text-xs font-medium shadow-none"
            onClick={addBlank}
          >
            <Plus className="h-3.5 w-3.5" />
            Add blank
          </Button>
        </div>
      </div>

      {markerCount > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground/80">
            Correct answers
          </p>
          <div className="overflow-hidden rounded-lg border border-border/60 bg-card/30">
            {blanks.map((blank, index) => (
              <div
                key={blank.id}
                className={cn(
                  'flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center',
                  index > 0 && 'border-t border-border/50',
                )}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <InlineSentenceText
                    value={blank.answers[0] ?? ''}
                    disabled={disabled}
                    placeholder="Correct answer"
                    onChange={(nextValue) => {
                      const next = [...blanks];
                      next[index] = { ...blank, answers: [nextValue] };
                      updateBlanksConfig(next);
                    }}
                  />
                </div>
                <div className="min-w-0 flex-1 sm:max-w-[40%]">
                  <input
                    type="text"
                    value={(blank.alternatives ?? []).join(', ')}
                    disabled={disabled}
                    placeholder="Also accept (comma-separated)"
                    onChange={(event) => {
                      const alternatives = event.target.value
                        .split(',')
                        .map((value) => value.trim())
                        .filter(Boolean);
                      const next = [...blanks];
                      next[index] = { ...blank, alternatives };
                      updateBlanksConfig(next);
                    }}
                    className="w-full border-0 border-b border-border/40 bg-transparent px-0 py-1 text-xs text-muted-foreground outline-none placeholder:text-muted-foreground/50 focus:border-primary/35 disabled:opacity-60"
                  />
                </div>
                <label className="flex shrink-0 items-center gap-1.5 text-[10px] text-muted-foreground sm:ml-1">
                  <Checkbox
                    checked={blank.caseSensitive === true}
                    disabled={disabled}
                    className="h-3.5 w-3.5"
                    onCheckedChange={(checked) => {
                      const next = [...blanks];
                      next[index] = { ...blank, caseSensitive: checked === true };
                      updateBlanksConfig(next);
                    }}
                  />
                  Case sensitive
                </label>
              </div>
            ))}
          </div>

          <PartialCreditToggle
            checked={allowPartialCredit}
            disabled={disabled}
            onChange={(checked) => {
              const nextTitle = buildFillBlankTitleFromSegments(segments);
              schedulePersist(nextTitle, { blanks }, checked);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
