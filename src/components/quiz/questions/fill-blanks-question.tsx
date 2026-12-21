'use client';

import {
  countBlankMarkers,
  parseFillBlankTitleToSegments,
} from '@/utils/question-utils';
import { cn } from '@/lib/utils';

type BlankMeta = { id: string; position: number; placeholder?: string };

function InlineBlankInput({
  index,
  meta,
  value,
  disabled,
  showIndexLabel,
  onValueChange,
}: {
  index: number;
  meta?: BlankMeta;
  value: string;
  disabled?: boolean;
  showIndexLabel?: boolean;
  onValueChange: (value: string) => void;
}) {
  const label = meta?.placeholder?.trim() || `Answer for blank ${index + 1}`;
  const charWidth = Math.max(8, Math.min(18, (value.length || label.length) + 2));

  return (
    <span className="relative mx-0.5 inline-flex max-w-full align-baseline">
      <input
        type="text"
        value={value}
        disabled={disabled}
        onChange={(event) => onValueChange(event.target.value)}
        aria-label={label}
        autoComplete="off"
        spellCheck={false}
        placeholder={meta?.placeholder?.trim() || '…'}
        className={cn(
          'inline-block min-h-9 rounded-md border border-primary/25 bg-primary/[0.06] px-2.5 py-1.5',
          'text-center text-base font-medium text-foreground shadow-sm',
          'transition-all placeholder:font-normal placeholder:text-muted-foreground/70',
          'focus:border-primary focus:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/25',
          'disabled:cursor-not-allowed disabled:opacity-55',
        )}
        style={{ width: `${charWidth}ch`, minWidth: '5.5rem', maxWidth: '100%' }}
      />
      {showIndexLabel ? (
        <span
          className="pointer-events-none absolute -bottom-3 left-1/2 -translate-x-1/2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground/80"
          aria-hidden
        >
          {index + 1}
        </span>
      ) : null}
    </span>
  );
}

function FallbackBlankList({
  title,
  blanks,
  values,
  onChange,
  disabled,
}: {
  title: string;
  blanks: BlankMeta[];
  values: string[];
  onChange: (values: string[]) => void;
  disabled?: boolean;
}) {
  const sorted = [...blanks].sort((a, b) => a.position - b.position);

  return (
    <div className="space-y-4">
      {title.trim() ? (
        <p className="mb-4 text-base leading-relaxed text-foreground">{title}</p>
      ) : null}
      <ul className="space-y-3">
        {sorted.map((blank, index) => (
          <li key={blank.id} className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
            <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Blank {index + 1}
            </span>
            <input
              type="text"
              value={values[index] ?? ''}
              disabled={disabled}
              onChange={(event) => {
                const next = [...values];
                next[index] = event.target.value;
                onChange(next);
              }}
              placeholder={blank.placeholder?.trim() || 'Type your answer'}
              className={cn(
                'h-10 w-full flex-1 rounded-md border border-input bg-background px-3 text-base',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
              )}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FillBlanksQuestion({
  title,
  blanks,
  values,
  onChange,
  disabled,
}: {
  title: string;
  blanks: BlankMeta[];
  values: string[];
  onChange: (values: string[]) => void;
  disabled?: boolean;
}) {
  const sorted = [...blanks].sort((a, b) => a.position - b.position);
  const markerCount = countBlankMarkers(title);

  if (markerCount === 0 && sorted.length > 0) {
    return (
      <FallbackBlankList
        title={title}
        blanks={blanks}
        values={values}
        onChange={onChange}
        disabled={disabled}
      />
    );
  }

  const segments = parseFillBlankTitleToSegments(title);
  let blankIndex = 0;

  return (
    <div className="border-l-2 border-blue-300 pl-5">
      <div className="text-lg font-medium leading-[2.75rem] text-slate-900">
        {segments.map((segment, segmentIndex) => {
          if (segment.type === 'text') {
            if (!segment.value) return null;
            return (
              <span key={`t-${segmentIndex}`} className="whitespace-pre-wrap">
                {segment.value}
              </span>
            );
          }

          const idx = blankIndex;
          blankIndex += 1;

          return (
            <InlineBlankInput
              key={`b-${segment.id}-${segmentIndex}`}
              index={idx}
              meta={sorted[idx]}
              value={values[idx] ?? ''}
              disabled={disabled}
              showIndexLabel={sorted.length > 1}
              onValueChange={(nextValue) => {
                const next = [...values];
                next[idx] = nextValue;
                onChange(next);
              }}
            />
          );
        })}
      </div>
      {sorted.length > 1 ? (
        <p className="mt-5 text-xs text-muted-foreground">
          Fill in all {sorted.length} blanks to continue.
        </p>
      ) : null}
    </div>
  );
}

/** Readable title for headers / review when markers are stored in the title string. */
export function fillBlankTitleForDisplay(title: string): string {
  return title.replace(/\[blank\]/gi, ' ______ ').replace(/\s+/g, ' ').trim();
}
