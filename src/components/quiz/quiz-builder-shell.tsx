'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Database,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { BUILDER_CONTENT_OUTER_CLASS } from '@/components/course-builder/builder-lesson-shell';
import { cn } from '@/lib/utils';

export type QuizBuilderView = 'builder' | 'settings';

/** Backend has no null maxAttempts — use a high value for "Unlimited". */
export const QUIZ_UNLIMITED_ATTEMPTS = 999;

interface QuizBuilderShellProps {
  view: QuizBuilderView;
  onViewChange: (view: QuizBuilderView) => void;
  title: string;
  onTitleChange?: (value: string) => void;
  titlePlaceholder?: string;
  titleError?: string | null;
  timeLimitMinutes: string;
  onTimeLimitChange?: (value: string) => void;
  unlimitedTime: boolean;
  onUnlimitedTimeChange?: (value: boolean) => void;
  totalMarks: number;
  passingScore: number;
  onPassingScoreChange?: (value: number) => void;
  maxAttempts: number;
  onMaxAttemptsChange?: (value: number) => void;
  unlimitedAttempts: boolean;
  onUnlimitedAttemptsChange?: (value: boolean) => void;
  isVisible?: boolean;
  onVisibilityToggle?: () => void;
  onAddQuestion?: () => void;
  onSave?: () => void;
  saveLabel?: string;
  onDelete?: () => void;
  onOpenQuestionBank?: () => void;
  isSaving?: boolean;
  /** Instructor draft sync indicator (standalone exam builder). */
  draftSaveStatus?: ReactNode;
  readOnly?: boolean;
  leadingActions?: ReactNode;
  /** Extra toolbar controls (e.g. course publish when opened from the course builder). */
  toolbarActions?: ReactNode;
  builderContent: ReactNode;
  settingsContent: ReactNode;
  className?: string;
  stickyTopClassName?: string;
  appearance?: 'default' | 'exam';
}

function MetaLabel({ children }: { children: ReactNode }) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
      {children}
    </p>
  );
}

const ghostMetaInputClassName =
  'h-8 w-16 border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0 focus-visible:ring-offset-0';

function findVerticalScrollParent(node: HTMLElement | null): HTMLElement | null {
  let parent = node?.parentElement ?? null;
  while (parent) {
    const { overflowY } = window.getComputedStyle(parent);
    if (overflowY === 'auto' || overflowY === 'scroll') {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

function ToolbarTextButton({
  label,
  icon,
  onClick,
  disabled,
  className,
  variant = 'ghost',
}: {
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  variant?: 'ghost' | 'outline' | 'destructive';
}) {
  return (
    <Button
      type="button"
      variant={variant === 'destructive' ? 'ghost' : variant}
      size="sm"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'h-8 gap-1.5 px-2.5 text-xs font-medium shadow-none',
        variant === 'destructive' && 'text-destructive hover:bg-destructive/10 hover:text-destructive',
        className,
      )}
    >
      {icon}
      <span>{label}</span>
    </Button>
  );
}

export function QuizBuilderShell({
  view,
  onViewChange,
  title,
  onTitleChange,
  titlePlaceholder = 'Untitled Quiz',
  titleError = null,
  timeLimitMinutes,
  onTimeLimitChange,
  unlimitedTime,
  onUnlimitedTimeChange,
  totalMarks,
  passingScore,
  onPassingScoreChange,
  maxAttempts,
  onMaxAttemptsChange,
  unlimitedAttempts,
  onUnlimitedAttemptsChange,
  isVisible = true,
  onVisibilityToggle,
  onAddQuestion,
  onSave,
  saveLabel = 'Save',
  onDelete,
  onOpenQuestionBank,
  isSaving = false,
  draftSaveStatus,
  readOnly = false,
  leadingActions,
  toolbarActions,
  builderContent,
  settingsContent,
  className,
  stickyTopClassName = 'top-0',
  appearance = 'default',
}: QuizBuilderShellProps) {
  const shellRef = useRef<HTMLDivElement>(null);
  const [scrollRoot, setScrollRoot] = useState<HTMLElement | null>(null);
  const [toolbarPinned, setToolbarPinned] = useState(false);

  useLayoutEffect(() => {
    setScrollRoot(findVerticalScrollParent(shellRef.current));
  }, []);

  const toolbarRow = (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 px-5 transition-[padding,box-shadow] duration-300 ease-out sm:px-6',
        toolbarPinned ? 'py-2' : 'py-2.5',
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {leadingActions}
        <div className="inline-flex rounded-full border border-border/70 bg-muted/30 p-0.5">
          <button
            type="button"
            onClick={() => onViewChange('builder')}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:text-[13px]',
              view === 'builder'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-foreground/80 hover:bg-muted/60',
            )}
          >
            Builder
          </button>
          <button
            type="button"
            onClick={() => onViewChange('settings')}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:text-[13px]',
              view === 'settings'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-foreground/80 hover:bg-muted/60',
            )}
          >
            Settings
          </button>
        </div>
        {toolbarPinned && view === 'builder' ? (
          <p className="max-w-[10rem] truncate text-xs font-semibold text-foreground sm:max-w-md sm:text-sm">
            {title.trim() || titlePlaceholder}
          </p>
        ) : null}
      </div>

      {!readOnly ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {draftSaveStatus ? (
            <div className="order-last w-full flex justify-end sm:order-none sm:w-auto">{draftSaveStatus}</div>
          ) : null}
          {toolbarActions}
          {onAddQuestion ? (
            <ToolbarTextButton
              label="Add question"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={onAddQuestion}
            />
          ) : null}
          {onOpenQuestionBank ? (
            <ToolbarTextButton
              label="Question bank"
              icon={<Database className="h-3.5 w-3.5" />}
              onClick={onOpenQuestionBank}
            />
          ) : null}
          {onSave ? (
            <ToolbarTextButton
              label={saveLabel}
              disabled={isSaving}
              className="text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
              icon={
                isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )
              }
              onClick={onSave}
            />
          ) : null}
          {onVisibilityToggle ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn(
                'h-8 gap-1.5 px-2.5 text-xs font-semibold shadow-none',
                isVisible
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
              )}
              onClick={onVisibilityToggle}
            >
              {isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span className="hidden min-[420px]:inline">
                {isVisible ? 'Visible to learners' : 'Hidden from learners'}
              </span>
              <span className="min-[420px]:hidden">{isVisible ? 'Visible' : 'Hidden'}</span>
            </Button>
          ) : null}
          {onDelete ? (
            <ToolbarTextButton
              label="Delete"
              variant="destructive"
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={onDelete}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );

  const metaSection = (
    <div className="border-b border-border/50 px-5 pb-4 pt-5 sm:px-6">
      <div className="space-y-4">
        <div className="space-y-1.5">
          <input
            value={title}
            readOnly={readOnly}
            onChange={readOnly ? undefined : (event) => onTitleChange?.(event.target.value)}
            placeholder={titlePlaceholder}
            aria-invalid={Boolean(titleError)}
            className={cn(
              'w-full border-0 border-b-2 bg-transparent pb-2 text-[22px] font-bold tracking-tight text-foreground outline-none transition-colors placeholder:text-muted-foreground/50 focus:outline-none focus:ring-0',
              titleError
                ? 'border-destructive focus:border-destructive'
                : 'border-primary/70 focus:border-primary',
              readOnly && 'cursor-default',
            )}
          />
          {titleError ? (
            <p className="text-[12px] font-medium text-destructive">{titleError}</p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5">
            <MetaLabel>Time Limit</MetaLabel>
            <div className="flex items-center gap-2">
              <Switch
                size="sm"
                checked={unlimitedTime}
                disabled={readOnly}
                onCheckedChange={(checked) => {
                  onUnlimitedTimeChange?.(checked);
                  if (checked) onTimeLimitChange?.('');
                }}
                aria-label="Unlimited time"
              />
              {unlimitedTime || readOnly ? (
                <span className="text-sm font-medium text-foreground">
                  {unlimitedTime ? 'Unlimited' : `${timeLimitMinutes || 'No limit'} min`}
                </span>
              ) : (
                <>
                  <Input
                    type="number"
                    min={1}
                    value={timeLimitMinutes}
                    onChange={(event) => onTimeLimitChange?.(event.target.value)}
                    placeholder="30"
                    className={ghostMetaInputClassName}
                  />
                  <span className="text-sm text-muted-foreground">min</span>
                </>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <MetaLabel>Total Marks</MetaLabel>
            <p className="text-sm font-medium text-foreground">
              {totalMarks} {totalMarks === 1 ? 'mark' : 'marks'}
            </p>
          </div>

          <div className="space-y-1.5">
            <MetaLabel>Passing Score</MetaLabel>
            <div className="flex items-center gap-1.5">
              {readOnly ? (
                <span className="text-sm font-medium text-foreground">{passingScore}</span>
              ) : (
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={passingScore}
                  onChange={(event) => onPassingScoreChange?.(Number(event.target.value) || 0)}
                  className={ghostMetaInputClassName}
                />
              )}
              <span className="text-sm text-muted-foreground">% marks</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <MetaLabel>Max Attempts</MetaLabel>
            <div className="flex items-center gap-2">
              <Switch
                size="sm"
                checked={unlimitedAttempts}
                disabled={readOnly}
                onCheckedChange={(checked) => onUnlimitedAttemptsChange?.(checked)}
                aria-label="Unlimited attempts"
              />
              {unlimitedAttempts || readOnly ? (
                <span className="text-sm font-medium text-foreground">
                  {unlimitedAttempts
                    ? 'Unlimited'
                    : `${maxAttempts} ${maxAttempts === 1 ? 'time' : 'times'}`}
                </span>
              ) : (
                <>
                  <Input
                    type="number"
                    min={1}
                    value={maxAttempts}
                    onChange={(event) => onMaxAttemptsChange?.(Number(event.target.value) || 1)}
                    className={ghostMetaInputClassName}
                  />
                  <span className="text-sm text-muted-foreground">times</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  useEffect(() => {
    const onScroll = () => {
      const offset = scrollRoot ? scrollRoot.scrollTop : window.scrollY;
      setToolbarPinned(offset > 6);
    };

    onScroll();
    scrollRoot?.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      scrollRoot?.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onScroll);
    };
  }, [scrollRoot]);

  return (
    <div ref={shellRef} className={cn(BUILDER_CONTENT_OUTER_CLASS, className)}>
      <article className={cn('flex w-full flex-col bg-white', appearance === 'exam' ? 'rounded-md border border-border shadow-none' : 'rounded-xl border-2 border-primary/20 shadow-sm')}>
        <div
          className={cn(
            'sticky z-40 border-b bg-white/95 backdrop-blur-md transition-[box-shadow,border-color] duration-300 ease-out',
            stickyTopClassName,
            toolbarPinned ? 'border-border/80 shadow-md' : 'border-border/50 shadow-none',
          )}
        >
          {toolbarRow}
        </div>

        {metaSection}

        <div className={appearance === 'exam' && view === 'builder' ? 'min-w-0' : 'px-5 py-5 sm:px-6'}>
          {view === 'builder' ? builderContent : settingsContent}
        </div>
      </article>
    </div>
  );
}
