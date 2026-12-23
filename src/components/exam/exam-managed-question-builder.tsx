'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ChevronDown,
  Copy,
  GripVertical,
  Loader2,
  MoreHorizontal,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import TiptapEditor from '@/components/editor/TiptapEditor';
import { examQueryKeys, useExamDetail } from '@/hooks/use-exam';
import { applyExamQuestionOptionCorrectFlags } from '@/lib/assessment-query-cache';
import { useExamBuilderDraftContext } from '@/contexts/exam-builder-draft-context';
import { reconcileOrderedQuestionsAfterIdPromotion } from '@/lib/exam-question-cache-merge';
import { getQuestionEditorKey } from '@/lib/exam-question-editor-key';
import { useExamQuestionDraftGateway } from '@/hooks/use-exam-question-draft-gateway';
import { markDraftQuestionTypeTransition } from '@/lib/exam-draft-payload';
import { QuestionType, type Question, type QuestionOption } from '@/types/question';
import {
  createEmptyDraftQuestion,
  getDefaultOptionsForType,
  nextOptionLabel,
  questionOptionsChanged,
} from '@/lib/quiz-utils';
import { ExamQuestionTypeSelect } from '@/components/quiz/exam-question-type-select';
import { QuestionConfigAuthoring } from '@/components/quiz/question-config-authoring';
import {
  countBlankMarkers,
  defaultConfigForType,
  defaultFillBlankStarter,
  isLongTextType,
  isOptionBasedType,
} from '@/utils/question-utils';
import { DeleteQuestionConfirmButton } from '@/components/quiz/delete-question-confirm-button';
import { cn } from '@/lib/utils';
import { useQueryClient } from '@tanstack/react-query';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ExamManagedQuestionBuilderProps {
  examId: string;
  moduleId?: string | null;
  readOnly?: boolean;
  addQuestionRef?: MutableRefObject<(() => void) | null>;
}

function displayTitle(value: string) {
  if (value === 'Untitled question' || value === 'New question') return '';
  return value;
}

function ManagedQuestionCard({
  examId,
  moduleId,
  question,
  index,
  readOnly,
  onDeleted,
  onActivate,
}: {
  examId: string;
  moduleId?: string | null;
  question: Question;
  index: number;
  readOnly?: boolean;
  onDeleted: () => void;
  onActivate: () => void;
}) {
  const [title, setTitle] = useState(displayTitle(question.title));
  const [instructions, setInstructions] = useState(question.instructions ?? '');
  const instructionsTouchedRef = useRef(false);
  const instructionsRevisionRef = useRef(0);
  const [instructionError, setInstructionError] = useState<string | null>(null);
  const [explanation, setExplanation] = useState(question.explanation ?? '');
  const [points, setPoints] = useState(question.points);
  const [type, setType] = useState(question.type);
  const [config, setConfig] = useState<Record<string, unknown>>(() => {
    if (question.config && typeof question.config === 'object') {
      return question.config as Record<string, unknown>;
    }
    return (defaultConfigForType(question.type) ?? {}) as Record<string, unknown>;
  });
  const [allowPartialCredit, setAllowPartialCredit] = useState(
    question.allowPartialCredit ?? false,
  );
  const [advancedOpen, setAdvancedOpen] = useState(
    Boolean(question.explanation || question.instructions),
  );
  const editorKey = getQuestionEditorKey(question.id);

  useEffect(() => {
    setTitle(displayTitle(question.title));
    setInstructions(question.instructions ?? '');
    instructionsTouchedRef.current = false;
    setInstructionError(null);
    setExplanation(question.explanation ?? '');
    setPoints(question.points);
    setType(question.type);
    setAllowPartialCredit(question.allowPartialCredit ?? false);
    if (question.config && typeof question.config === 'object') {
      setConfig(question.config as Record<string, unknown>);
    } else {
      setConfig((defaultConfigForType(question.type) ?? {}) as Record<string, unknown>);
    }
  }, [editorKey]);

  const gateway = useExamQuestionDraftGateway(examId, moduleId);
  const queryClient = useQueryClient();
  const [optimisticCorrect, setOptimisticCorrect] = useState<Record<string, boolean> | null>(null);
  const [pendingOptions, setPendingOptions] = useState<QuestionOption[]>([]);

  const displayOptions = useMemo(() => {
    if (pendingOptions.length === 0) return question.options;
    const serverIds = new Set(question.options.map((option) => option.id));
    const extra = pendingOptions.filter((option) => !serverIds.has(option.id));
    return [...question.options, ...extra];
  }, [pendingOptions, question.options]);

  useEffect(() => {
    setPendingOptions((prev) => {
      if (prev.length === 0) return prev;
      return prev.filter(
        (pending) =>
          !question.options.some(
            (server) =>
              server.text === pending.text && server.isCorrect === pending.isCorrect,
          ),
      );
    });
  }, [question.options]);

  useEffect(() => {
    setPendingOptions([]);
  }, [editorKey]);

  useEffect(() => {
    if (!optimisticCorrect) return;
    const settled = displayOptions.every((option) => {
      if (!(option.id in optimisticCorrect)) return true;
      return option.isCorrect === optimisticCorrect[option.id];
    });
    if (settled) setOptimisticCorrect(null);
  }, [displayOptions, optimisticCorrect]);

  const handleSaveMeta = async (nextInstructions = instructions) => {
    if (nextInstructions.length > 5000) {
      setInstructionError('Instructions must be 5,000 characters or fewer, including formatting.');
      return;
    }
    setInstructionError(null);
    await gateway.updateQuestionAsync({
      questionId: question.id,
      payload: {
        title: title.trim() || 'Untitled question',
        instructions: nextInstructions.trim(),
        explanation: explanation.trim() || undefined,
        points,
        type,
        allowPartialCredit,
        config,
      },
      debounced: true,
    });
  };

  const [isTypeChanging, setIsTypeChanging] = useState(false);

  const handleTypeChange = async (nextType: QuestionType) => {
    if (nextType === type || isTypeChanging) return;
    let nextConfig = defaultConfigForType(nextType) ?? {};
    let nextTitle = title;
    if (nextType === QuestionType.FILL_BLANKS && countBlankMarkers(title) === 0) {
      const starter = defaultFillBlankStarter();
      nextConfig = starter.config;
      nextTitle = starter.title;
      setTitle(nextTitle);
    }
    const previousType = type;
    setType(nextType);
    setConfig(nextConfig);
    setAllowPartialCredit(false);
    setIsTypeChanging(true);
    try {
      await gateway.updateQuestionAsync({
        questionId: question.id,
        payload: markDraftQuestionTypeTransition({
          type: nextType,
          ...(nextType === QuestionType.FILL_BLANKS && countBlankMarkers(nextTitle) > 0
            ? { title: nextTitle }
            : {}),
          config: nextConfig,
          allowPartialCredit: false,
          resetOptionsForType: true,
        }),
        debounced: false,
      });
    } catch {
      setType(previousType);
      void queryClient.invalidateQueries({ queryKey: examQueryKeys.detail(examId) });
    } finally {
      setIsTypeChanging(false);
    }
  };

  const handleConfigSave = async (
    nextConfig: Record<string, unknown>,
    nextPartial = allowPartialCredit,
  ) => {
    setConfig(nextConfig);
    await gateway.updateQuestionAsync({
      questionId: question.id,
      payload: { config: nextConfig, allowPartialCredit: nextPartial },
      debounced: false,
    });
  };

  const handleFillBlankPersist = ({
    title: nextTitle,
    config: nextConfig,
    allowPartialCredit: nextPartial = allowPartialCredit,
  }: {
    title: string;
    config: Record<string, unknown>;
    allowPartialCredit?: boolean;
  }) => {
    setTitle(nextTitle);
    setConfig(nextConfig);
    setAllowPartialCredit(nextPartial);
    void gateway.updateQuestionAsync({
      questionId: question.id,
      payload: {
        title: nextTitle.trim() || 'Untitled question',
        config: nextConfig,
        allowPartialCredit: nextPartial,
      },
      debounced: true,
    });
  };

  const handleOptionCorrectChange = (optionId: string, checked: boolean) => {
    const single = type === QuestionType.SINGLE_CHOICE || type === QuestionType.TRUE_FALSE;
    const flags = Object.fromEntries(
      displayOptions.map((option) => [
        option.id,
        single
          ? option.id === optionId && checked
          : option.id === optionId
            ? checked
            : option.isCorrect,
      ]),
    );
    setOptimisticCorrect(flags);

    const syncFlags: Record<string, boolean> = {};
    for (const option of displayOptions) {
      const next = flags[option.id] ?? option.isCorrect;
      if (next !== option.isCorrect) {
        syncFlags[option.id] = next;
      }
    }

    if (Object.keys(syncFlags).length > 0) {
      applyExamQuestionOptionCorrectFlags(queryClient, examId, question.id, syncFlags);
    }

    if (Object.keys(syncFlags).length === 0) return;

    void (async () => {
      try {
        await gateway.syncOptionCorrectFlagsAsync({
          questionId: question.id,
          flags: syncFlags,
        });
      } catch {
        void queryClient.invalidateQueries({ queryKey: examQueryKeys.detail(examId) });
        setOptimisticCorrect(null);
      }
    })();
  };

  const handleDuplicate = async () => {
    const { questionId: newQuestionId } = await gateway.createQuestionAsync({
      title: title.trim() || 'Untitled question',
      type,
      points,
      explanation: explanation.trim() || undefined,
      instructions: instructions.trim() || undefined,
      allowPartialCredit,
      config,
    });

    if (!isOptionBasedType(type)) {
      return;
    }

    for (let optionIndex = 0; optionIndex < question.options.length; optionIndex += 1) {
      const option = question.options[optionIndex];
      await gateway.createOptionAsync({
        questionId: newQuestionId,
        payload: {
          text: option.text,
          isCorrect: option.isCorrect,
          order: optionIndex + 1,
        },
      });
    }
  };

  const isStructuralBusy = isTypeChanging;

  const showInstructions = isLongTextType(type) || type === QuestionType.FILE_UPLOAD;
  const showOptions = isOptionBasedType(type);
  const disabled = readOnly || isStructuralBusy;
  const isBusy = disabled;

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: question.id,
    disabled: readOnly,
  });

  return (
    <div
      id={`exam-question-${question.id}`}
      ref={setNodeRef}
      tabIndex={-1}
      onFocusCapture={onActivate}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'scroll-mt-20 outline-none focus-visible:ring-2 focus-visible:ring-primary/30',
        isDragging && 'z-10 bg-muted/30 opacity-80',
      )}
    >
      <div className="flex flex-wrap items-center gap-2 px-1 py-1.5">
        {!readOnly ? (
          <button
            type="button"
            className="cursor-grab rounded p-1 text-muted-foreground hover:bg-muted active:cursor-grabbing"
            aria-label="Drag to reorder"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" />
          </button>
        ) : null}

        <span className="inline-flex h-6 items-center rounded-full bg-slate-100 px-2.5 text-[11px] font-semibold text-slate-600">
          Q{index + 1}
        </span>

        <ExamQuestionTypeSelect
          value={type}
          onValueChange={(value) => void handleTypeChange(value)}
          disabled={readOnly || isTypeChanging}
        />

        <div className="flex items-center gap-1.5">
          <Input
            type="number"
            min={1}
            value={points}
            disabled={disabled}
            onChange={(event) => setPoints(Number(event.target.value) || 1)}
            onBlur={() => void handleSaveMeta()}
            className="h-8 w-14 border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          <span className="text-xs text-muted-foreground">Marks</span>
        </div>

        {!readOnly ? (
          <div className="ml-auto flex items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground"
              disabled={isBusy}
              onClick={() => void handleDuplicate()}
              aria-label="Duplicate question"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
            <DeleteQuestionConfirmButton
              disabled={isBusy}
              isPending={false}
              questionLabel={title || question.title}
              onConfirm={async () => {
                await gateway.deleteQuestionAsync(question.id);
                onDeleted();
              }}
            />
          </div>
        ) : null}
      </div>

      <div className="space-y-3 px-1 pb-3 pt-1">
        {type !== QuestionType.FILL_BLANKS ? (
          <Input
            value={title}
            disabled={disabled}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => void handleSaveMeta()}
            placeholder="Click to enter your question..."
            className="h-auto rounded-none border-0 border-b border-transparent bg-transparent px-0 py-1 text-[15px] shadow-none focus-visible:border-primary/40 focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        ) : null}

        <QuestionConfigAuthoring
          type={type}
          title={title}
          config={config}
          allowPartialCredit={allowPartialCredit}
          disabled={readOnly || isTypeChanging}
          onTitleChange={setTitle}
          onTitleBlur={type === QuestionType.FILL_BLANKS ? undefined : () => void handleSaveMeta()}
          onPersistFillBlank={handleFillBlankPersist}
          onConfigChange={(next) => type === QuestionType.FILL_BLANKS ? setConfig(next) : void handleConfigSave(next)}
          onAllowPartialCreditChange={(next) => type === QuestionType.FILL_BLANKS ? setAllowPartialCredit(next) : void handleConfigSave(config, next)}
        />

        {showInstructions ? (
          <div className="space-y-2">
          <p className="text-sm font-medium">Response instructions</p>
          <TiptapEditor
            name={`exam-question-instructions-${question.id}`}
            content={instructions}
            isPreview={Boolean(disabled)}
            onChange={(value) => { instructionsTouchedRef.current = true; instructionsRevisionRef.current += 1; setInstructions(value); setInstructionError(value.length > 5000 ? 'Instructions must be 5,000 characters or fewer, including formatting.' : null); }}
            onBlur={(value) => {
              if (!instructionsTouchedRef.current || disabled || value.length > 5000) return;
              const revision = instructionsRevisionRef.current;
              void handleSaveMeta(value).then(() => { if (revision === instructionsRevisionRef.current) instructionsTouchedRef.current = false; }).catch(() => undefined);
            }}
            placeholder={
              isLongTextType(type)
                ? 'Tell learners what to include in their response (optional)'
                : 'Upload instructions for learners (optional)'
            }
            compact
            toolbar="minimal"
            allowInserts={false}
            stickyToolbar={false}
          />
          {instructionError ? <p role="alert" className="text-xs text-destructive">{instructionError}</p> : null}
          </div>
        ) : null}

        {showOptions && isTypeChanging ? (
          <div className="space-y-2" aria-busy="true">
            {getDefaultOptionsForType(type).map((option) => <div key={option.clientId} className="flex items-center gap-3 rounded-md bg-slate-50 px-3 py-2 text-sm"><span className="h-4 w-4 rounded-full border border-slate-300" />{option.text}</div>)}
            <p role="status" className="px-2 text-xs text-muted-foreground">Saving question type...</p>
          </div>
        ) : showOptions ? (
          <div className="space-y-2">
            {displayOptions.map((option) => {
              const isSingle =
                type === QuestionType.SINGLE_CHOICE || type === QuestionType.TRUE_FALSE;
              const isCorrect = optimisticCorrect?.[option.id] ?? option.isCorrect;

              return (
                <div
                  key={option.id}
                  className={cn(
                    'flex items-center gap-2 py-1',
                    isCorrect && 'text-foreground',
                  )}
                >
                  {isSingle ? (
                    <button
                      type="button"
                      disabled={disabled}
                      className={cn(
                        'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                        isCorrect
                          ? 'border-primary bg-primary'
                          : 'border-slate-300 bg-white',
                      )}
                      onClick={() => void handleOptionCorrectChange(option.id, true)}
                      aria-label="Mark as correct"
                    >
                      {isCorrect ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      ) : null}
                    </button>
                  ) : (
                    <Checkbox
                      checked={isCorrect}
                      disabled={disabled}
                      onCheckedChange={(checked) =>
                        void handleOptionCorrectChange(option.id, checked === true)
                      }
                    />
                  )}
                  <Input
                    defaultValue={option.text}
                    disabled={type === QuestionType.TRUE_FALSE || disabled}
                    onBlur={async (event) => {
                      const nextText = event.target.value.trim();
                      if (nextText && nextText !== option.text) {
                        await gateway.updateOptionAsync({
                          optionId: option.id,
                          payload: { text: nextText },
                          questionId: question.id,
                          debounced: true,
                        });
                      }
                    }}
                    className="h-9 flex-1 rounded-none border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                  />
                  {!readOnly &&
                  type !== QuestionType.TRUE_FALSE &&
                  displayOptions.length > 2 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-destructive"
                      disabled={isBusy}
                      onClick={() => {
                        setPendingOptions((prev) => prev.filter((item) => item.id !== option.id));
                        void gateway.deleteOptionAsync(option.id, question.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              );
            })}
            {!readOnly && type !== QuestionType.TRUE_FALSE ? (
              <button
                type="button"
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 px-2 py-1 text-[13px] font-medium text-primary hover:underline disabled:opacity-50"
                onClick={async () => {
                  const nextOrder = displayOptions.length + 1;
                  const created = await gateway.createOptionAsync({
                    questionId: question.id,
                    payload: {
                      text: nextOptionLabel(displayOptions.length),
                      isCorrect: false,
                      order: nextOrder,
                    },
                  });
                  if (created) {
                    setPendingOptions((prev) => [...prev, created]);
                  }
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add option
              </button>
            ) : null}
          </div>
        ) : null}

        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Advanced Settings
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform',
                  advancedOpen && 'rotate-180',
                )}
              />
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-3">
            <Textarea
              value={explanation}
              disabled={disabled}
              onChange={(event) => setExplanation(event.target.value)}
              onBlur={() => void handleSaveMeta()}
              placeholder="Explain the correct answer (optional)"
              rows={3}
            />
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  );
}

export function ExamManagedQuestionBuilder({
  examId,
  moduleId,
  readOnly = false,
  addQuestionRef,
}: ExamManagedQuestionBuilderProps) {
  const { data: exam, isPending } = useExamDetail(examId);
  const examDraft = useExamBuilderDraftContext();
  const gateway = useExamQuestionDraftGateway(examId, moduleId);
  const sections: Array<{ id: string; title: string; order: number }> = exam?.sections ?? [];

  const serverQuestions = useMemo(() => {
    const list = exam?.questions ?? [];
    return [...list].sort((a, b) => a.order - b.order);
  }, [exam?.questions]);

  const [orderedQuestions, setOrderedQuestions] = useState<Question[]>(serverQuestions);
  const [activeQuestionEditorKey, setActiveQuestionEditorKey] = useState<string | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(() => new Set());
  const visibleSections = [
    ...sections,
    ...(orderedQuestions.some((question) => !question.examSectionId)
      ? [{ id: '', title: 'Unsectioned', order: Number.MAX_SAFE_INTEGER }]
      : []),
  ];

  const toggleSection = (id: string) => {
    setCollapsedSections((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renameSection = (id: string, original: string, input: HTMLInputElement) => {
    const title = input.value.trim();
    if (title && title !== original) {
      gateway.manageSectionMutate({ action: 'rename', sectionId: id, title });
    }
    else input.value = original;
  };

  useEffect(() => {
    setOrderedQuestions((previous) => {
      if (previous.length !== serverQuestions.length) {
        return serverQuestions;
      }
      const previousIds = previous.map((item) => item.id).join('|');
      const serverIds = serverQuestions.map((item) => item.id).join('|');
      if (previousIds !== serverIds) {
        const maps = examDraft?.clientQuestionIdToServerIdRef.current ?? {};
        if (Object.keys(maps).length > 0) {
          return reconcileOrderedQuestionsAfterIdPromotion(previous, serverQuestions, maps);
        }
        return serverQuestions;
      }
      return serverQuestions.map((serverQuestion) => {
        const local = previous.find((item) => item.id === serverQuestion.id);
        if (!local) return serverQuestion;
        if (
          local.type !== serverQuestion.type ||
          local.order !== serverQuestion.order ||
          local.examSectionId !== serverQuestion.examSectionId ||
          questionOptionsChanged(local.options, serverQuestion.options)
        ) {
          return serverQuestion;
        }
        return local;
      });
    });
  }, [examDraft?.clientQuestionIdToServerIdRef, serverQuestions]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleAddQuestion = useCallback(
    async (type: QuestionType = QuestionType.SINGLE_CHOICE, sectionId?: string) => {
      if (sectionId) setCollapsedSections((previous) => { const next = new Set(previous); next.delete(sectionId); return next; });
      const draft = createEmptyDraftQuestion(type);
      await gateway.createQuestionAsync({
        title: 'Untitled question',
        type: draft.type,
        points: draft.points,
        allowPartialCredit: draft.allowPartialCredit ?? false,
        config: draft.config as Record<string, unknown> | undefined,
        sectionId,
        createDefaultOptions: true,
      });
    },
    [gateway],
  );

  useEffect(() => {
    if (!addQuestionRef) return;
    addQuestionRef.current = () => {
      void handleAddQuestion();
    };
    return () => {
      addQuestionRef.current = null;
    };
  }, [addQuestionRef, handleAddQuestion]);

  const handleDragEnd = (event: DragEndEvent) => {
    if (readOnly) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = orderedQuestions.findIndex((question) => question.id === active.id);
    const newIndex = orderedQuestions.findIndex((question) => question.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    if (orderedQuestions[oldIndex].examSectionId !== orderedQuestions[newIndex].examSectionId) return;

    const nextQuestions = arrayMove(orderedQuestions, oldIndex, newIndex);
    setOrderedQuestions(nextQuestions);
    void gateway.reorderQuestionsAsync(nextQuestions.map((question) => question.id));
  };

  if (isPending) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (orderedQuestions.length === 0 && sections.length === 0 && readOnly) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center gap-5">
        <p className="max-w-sm text-center text-[14px] text-muted-foreground">
          No questions added yet. Start by adding your first question.
        </p>
        {!readOnly ? (
          <Button
            type="button"
            className="h-10 gap-1.5 px-5"
            disabled={gateway.isCreatePending}
            onClick={() => void handleAddQuestion()}
          >
            {gateway.isCreatePending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Add Your First Question
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="grid min-w-0 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside aria-label="Exam questions" className="min-w-0 border-b bg-[#f7f9fb] lg:border-b-0 lg:border-r lg:border-border">
        <div className="lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <h2 className="text-xs font-semibold uppercase text-muted-foreground">Sections <span className="ml-1 font-normal">{sections.length}</span></h2>
            {!readOnly && <Button type="button" variant="ghost" size="icon" className="h-8 w-8" title="Add section" aria-label="Add section" disabled={gateway.isSectionPending} onClick={() => gateway.manageSectionMutate({ action: 'create', title: `Section ${sections.length + 1}` })}><Plus className="h-4 w-4" /></Button>}
          </div>
          <nav aria-label="Question navigation" className="flex max-w-full gap-2 overflow-x-auto pb-3 lg:max-h-[calc(100dvh-13rem)] lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden">
            {visibleSections.map((section) => (
              <div key={section.id || 'unsectioned'} className="w-56 shrink-0 lg:w-full">
                <div className="flex min-h-11 items-center gap-1 bg-[#45515f] px-3 text-white">
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-white hover:bg-white/15 hover:text-white" aria-label={`${collapsedSections.has(section.id) ? 'Expand' : 'Collapse'} ${section.title}`} aria-expanded={!collapsedSections.has(section.id)} onClick={() => toggleSection(section.id)}><ChevronDown className={cn('h-4 w-4 transition-transform', collapsedSections.has(section.id) && '-rotate-90')} /></Button>
                  {section.id && !readOnly ? <input key={`${section.id}-${section.title}`} aria-label="Section title" title={section.title} defaultValue={section.title} className="h-8 min-w-0 flex-1 truncate rounded-sm border-0 border-b border-transparent bg-transparent px-1 text-sm font-semibold text-white outline-none transition-colors hover:bg-white/10 focus:border-white/70 focus:bg-white/10 focus:text-clip" onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') { event.currentTarget.value = section.title; event.currentTarget.blur(); } }} onBlur={(event) => renameSection(section.id, section.title, event.currentTarget)} /> : <span title={section.title} className="min-w-0 flex-1 truncate px-1 text-sm font-semibold">{section.title}</span>}
                  {section.id && !readOnly && <Button type="button" variant="ghost" size="icon" title="Add question to section" aria-label={`Add question to ${section.title}`} className="h-7 w-7 shrink-0 text-white hover:bg-white/15 hover:text-white" disabled={gateway.isCreatePending || gateway.isSectionPending} onClick={() => void handleAddQuestion(QuestionType.SINGLE_CHOICE, section.id)}><Plus className="h-3.5 w-3.5" /></Button>}
                  {section.id && !readOnly && <Button type="button" variant="ghost" size="icon" title="Delete section (questions will be kept)" aria-label="Delete section" className="h-7 w-7 shrink-0 text-white hover:bg-white/15 hover:text-white" onClick={() => { if (window.confirm('Delete this section? Its questions will be kept.')) gateway.manageSectionMutate({ action: 'delete', sectionId: section.id }); }}><Trash2 className="h-3.5 w-3.5" /></Button>}
                </div>
            {!collapsedSections.has(section.id) && orderedQuestions.filter((question) => (question.examSectionId ?? '') === section.id).map((question) => {
              const index = orderedQuestions.findIndex((entry) => entry.id === question.id);
              const current = serverQuestions.find((entry) => entry.id === question.id) ?? question;
              const questionEditorKey = getQuestionEditorKey(question.id);
              const isActiveNav = activeQuestionEditorKey === questionEditorKey;
              return (
                <div key={questionEditorKey} className={cn('group flex items-center border-b border-border/60 bg-white transition-colors hover:bg-blue-50/50', isActiveNav && 'bg-blue-50')}>
                <button
                  key={questionEditorKey}
                  type="button"
                  aria-current={isActiveNav ? 'true' : undefined}
                  onClick={() => {
                    setActiveQuestionEditorKey(questionEditorKey);
                    setCollapsedSections((previous) => { const next = new Set(previous); next.delete(section.id); return next; });
                    requestAnimationFrame(() => {
                      const target = document.getElementById(`exam-question-${question.id}`);
                      target?.focus({ preventScroll: true });
                      target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
                    });
                  }}
                  className={cn('flex min-w-0 flex-1 items-start gap-2 border-l-2 px-3 py-3 text-left text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary', isActiveNav ? 'border-primary' : 'border-transparent')}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-muted text-[11px] font-semibold text-muted-foreground">{index + 1}</span>
                  <span className="min-w-0"><span className="block truncate font-medium text-foreground">{displayTitle(current.title) || 'Untitled question'}</span><span className="mt-1 block truncate text-[11px] text-muted-foreground">{current.type.replaceAll('_', ' ').toLowerCase()}</span></span>
                </button>
                {!readOnly && sections.length > 0 && <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" title="Question actions" aria-label={`Actions for question ${index + 1}`} className="mr-2 h-8 w-8 shrink-0 text-muted-foreground"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end"><DropdownMenuLabel>Question actions</DropdownMenuLabel>
                    <DropdownMenuSub><DropdownMenuSubTrigger disabled={sections.every((item) => item.id === question.examSectionId)}>Move to section</DropdownMenuSubTrigger><DropdownMenuSubContent>{sections.filter((item) => item.id !== question.examSectionId).map((item) => <DropdownMenuItem key={item.id} onSelect={() => gateway.manageSectionMutate({ action: 'move', questionId: question.id, sectionId: item.id })}>{item.title}</DropdownMenuItem>)}</DropdownMenuSubContent></DropdownMenuSub>
                    <DropdownMenuSub><DropdownMenuSubTrigger>Copy to section</DropdownMenuSubTrigger><DropdownMenuSubContent>{sections.map((item) => <DropdownMenuItem key={item.id} onSelect={() => gateway.manageSectionMutate({ action: 'copy', questionId: question.id, sectionId: item.id })}>{item.title}</DropdownMenuItem>)}</DropdownMenuSubContent></DropdownMenuSub>
                  </DropdownMenuContent>
                </DropdownMenu>}
                </div>
              );
            })}
              </div>
            ))}
          </nav>
        </div>
      </aside>
      <div className="min-w-0 p-3 sm:p-4">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext
          items={orderedQuestions.map((question) => question.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-8">
            {visibleSections.map((section) => {
              const questions = orderedQuestions.filter((question) => (question.examSectionId ?? '') === section.id);
              const collapsed = collapsedSections.has(section.id);
              return <section key={section.id || 'unsectioned'} className="min-w-0">
                <div className="mb-2 flex min-w-0 items-center gap-2 border-b border-border/60 pb-2">
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`${collapsed ? 'Expand' : 'Collapse'} ${section.title}`} aria-expanded={!collapsed} onClick={() => toggleSection(section.id)}>
                    <ChevronDown className={cn('h-4 w-4 transition-transform', collapsed && '-rotate-90')} />
                  </Button>
                  {section.id && !readOnly ? <input key={`${section.id}-${section.title}`} aria-label="Edit section title" title={section.title} defaultValue={section.title} className="min-w-0 flex-1 truncate rounded-sm border-0 border-b border-transparent bg-transparent px-1 py-1 text-base font-semibold text-foreground outline-none hover:border-border focus:border-primary focus:text-clip" onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') { event.currentTarget.value = section.title; event.currentTarget.blur(); } }} onBlur={(event) => renameSection(section.id, section.title, event.currentTarget)} /> : <h2 className="min-w-0 flex-1 truncate text-base font-semibold" title={section.title}>{section.title}</h2>}
                  <span className="shrink-0 text-xs text-muted-foreground">{questions.length} {questions.length === 1 ? 'question' : 'questions'}</span>
                </div>
                {!collapsed && <div className="divide-y divide-border/40">{questions.map((question) => (
              <ManagedQuestionCard
                key={getQuestionEditorKey(question.id)}
                examId={examId}
                moduleId={moduleId}
                question={question}
                index={orderedQuestions.findIndex((item) => item.id === question.id)}
                readOnly={readOnly}
                onDeleted={() => undefined}
                onActivate={() => setActiveQuestionEditorKey(getQuestionEditorKey(question.id))}
              />
            ))}
                  {!readOnly && <div className="flex justify-center pt-1"><Button type="button" variant="outline" className="h-10 gap-1.5 border-border/80 bg-white px-5 text-[13px] text-foreground hover:bg-muted/40" disabled={gateway.isCreatePending || gateway.isSectionPending} onClick={() => void handleAddQuestion(QuestionType.SINGLE_CHOICE, section.id || undefined)}>{gateway.isCreatePending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Add another question</Button></div>}
                </div>}
              </section>;
            })}
          </div>
        </SortableContext>
      </DndContext>

      {!readOnly && visibleSections.length === 0 ? (
        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="outline"
            className="h-10 gap-1.5 border-border/80 bg-white px-5 text-[13px] text-foreground hover:bg-muted/40"
            disabled={gateway.isCreatePending}
            onClick={() => void handleAddQuestion()}
          >
            {gateway.isCreatePending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Add Another Question
          </Button>
        </div>
      ) : null}
      </div>
    </div>
  );
}
