'use client';

import { useMemo } from 'react';
import {
  useCreateExamQuestion,
  useCreateExamQuestionOption,
  useDeleteExamQuestion,
  useDeleteExamQuestionOption,
  useReorderExamQuestions,
  useUpdateExamQuestion,
  useUpdateExamQuestionOption,
} from '@/hooks/use-exam';
import { useExamBuilderDraftContext } from '@/contexts/exam-builder-draft-context';
import { manageExamSection } from '@/api/exam.api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { examQueryKeys } from '@/hooks/use-exam';
import { refreshBuilderRevision } from '@/lib/refresh-builder-revision';
import { isClientGeneratedId } from '@/lib/exam-draft-replay-target';
import { toast } from '@/lib/toast';
import { getApiErrorMessage } from '@/lib/auth';
import {
  appendExamDetailQuestion,
  patchExamQuestionOption,
  removeExamDetailQuestion,
  removeExamQuestionOption,
  reorderExamDetailQuestions,
} from '@/lib/assessment-query-cache';
import { registerClientQuestionEditorKey } from '@/lib/exam-question-editor-key';
import type { ExamMutationResponse } from '@/types/exam.types';
import type {
  CreateQuestionOptionPayload,
  CreateQuestionPayload,
  Question,
  QuestionOption,
  UpdateQuestionOptionPayload,
  UpdateQuestionPayload,
} from '@/types/question';

function buildOptimisticExamQuestion(
  clientQuestionId: string,
  payload: CreateQuestionPayload & { sectionId?: string },
  order: number,
  examId: string,
): Question {
  return {
    id: clientQuestionId,
    examId,
    examSectionId: payload.sectionId ?? null,
    type: payload.type ?? ('SINGLE_CHOICE' as Question['type']),
    title: payload.title,
    instructions: payload.instructions ?? null,
    explanation: payload.explanation ?? null,
    points: payload.points ?? 1,
    order,
    allowPartialCredit: payload.allowPartialCredit ?? false,
    config: payload.config,
    options: [],
  };
}

export function useExamQuestionDraftGateway(examId: string, moduleId?: string | null) {
  const draft = useExamBuilderDraftContext();
  const queryClient = useQueryClient();

  const updateQuestion = useUpdateExamQuestion(examId, moduleId ?? undefined);
  const deleteQuestion = useDeleteExamQuestion(examId, moduleId ?? undefined);
  const createQuestion = useCreateExamQuestion(examId, moduleId ?? undefined);
  const createOption = useCreateExamQuestionOption(examId, moduleId ?? undefined);
  const updateOption = useUpdateExamQuestionOption(examId, moduleId ?? undefined);
  const deleteOption = useDeleteExamQuestionOption(examId, moduleId ?? undefined);
  const reorderQuestions = useReorderExamQuestions(examId, moduleId ?? undefined);

  const manageSectionDirect = useMutation({
    mutationFn: (payload: Parameters<typeof manageExamSection>[1]) =>
      manageExamSection(examId, payload),
    onSuccess: (response) => {
      queryClient.setQueryData(examQueryKeys.detail(examId), response);
      refreshBuilderRevision(queryClient);
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'Unable to update section.')),
  });

  return useMemo(() => {
    const useDraft = Boolean(draft?.enabled);

    const syncDraftInBackground = () => {
      void draft?.flushReplay({ silent: true });
    };

    return {
      useDraft,
      updateQuestionAsync: async (args: {
        questionId: string;
        payload: UpdateQuestionPayload & { resetOptionsForType?: boolean };
        debounced?: boolean;
      }) => {
        if (useDraft && draft) {
          await draft.enqueueQuestionPatch(args.questionId, args.payload, {
            kind: 'question',
            sourceQuestionId: args.questionId,
          }, { debounced: args.debounced });
          return;
        }
        await updateQuestion.mutateAsync(args);
      },
      deleteQuestionAsync: async (questionId: string) => {
        if (useDraft && draft) {
          removeExamDetailQuestion(queryClient, examId, questionId);
          await draft.enqueueQuestionDelete(questionId, {
            kind: 'question',
            sourceQuestionId: questionId,
          });
          syncDraftInBackground();
          return;
        }
        await deleteQuestion.mutateAsync(questionId);
      },
      createQuestionAsync: async (
        payload: CreateQuestionPayload & {
          sectionId?: string;
          createDefaultOptions?: boolean;
        },
      ): Promise<{ questionId: string }> => {
        if (useDraft && draft) {
          const cached = queryClient.getQueryData<ExamMutationResponse>(examQueryKeys.detail(examId));
          const order = (cached?.data?.questions?.length ?? 0) + 1;
          const { clientQuestionId } = await draft.enqueueQuestionCreate(payload);
          registerClientQuestionEditorKey(clientQuestionId);
          appendExamDetailQuestion(
            queryClient,
            examId,
            buildOptimisticExamQuestion(clientQuestionId, payload, order, examId),
          );
          syncDraftInBackground();
          return { questionId: clientQuestionId };
        }
        const response = await createQuestion.mutateAsync(payload);
        return { questionId: response.data.id };
      },
      createOptionAsync: async (args: {
        questionId: string;
        payload: CreateQuestionOptionPayload;
      }): Promise<QuestionOption | undefined> => {
        if (useDraft && draft) {
          const order = args.payload.order ?? 1;
          const { clientOptionId } = await draft.enqueueOptionCreate(args.questionId, {
            ...args.payload,
            order,
          });
          syncDraftInBackground();
          return {
            id: clientOptionId,
            questionId: args.questionId,
            text: args.payload.text,
            isCorrect: args.payload.isCorrect ?? false,
            order,
          };
        }
        if (isClientGeneratedId(args.questionId)) {
          return undefined;
        }
        const response = await createOption.mutateAsync(args);
        return response.data;
      },
      updateOptionAsync: async (args: {
        optionId: string;
        payload: UpdateQuestionOptionPayload;
        questionId?: string;
        debounced?: boolean;
      }) => {
        if (useDraft && draft) {
          if (args.questionId) {
            const cached = queryClient.getQueryData<ExamMutationResponse>(examQueryKeys.detail(examId));
            const question = cached?.data?.questions?.find((item) => item.id === args.questionId);
            const existing = question?.options?.find((item) => item.id === args.optionId);
            if (existing) {
              patchExamQuestionOption(queryClient, examId, args.questionId, {
                ...existing,
                questionId: args.questionId,
                text: args.payload.text ?? existing.text,
                isCorrect: args.payload.isCorrect ?? existing.isCorrect ?? false,
                order: args.payload.order ?? existing.order,
              });
            }
          }
          await draft.enqueueOptionPatch(
            args.optionId,
            args.payload,
            args.questionId
              ? {
                  kind: 'questionOption',
                  sourceQuestionId: args.questionId,
                  sourceOptionId: args.optionId,
                  ...(args.optionId.startsWith('client-o-')
                    ? { clientOptionId: args.optionId }
                    : {}),
                }
              : undefined,
            { debounced: args.debounced },
          );
          return;
        }
        if (isClientGeneratedId(args.optionId)) {
          return;
        }
        await updateOption.mutateAsync(args);
      },
      syncOptionCorrectFlagsAsync: async (args: {
        questionId: string;
        flags: Record<string, boolean>;
      }) => {
        const entries = Object.entries(args.flags);
        if (entries.length === 0) return;

        if (useDraft && draft) {
          const cached = queryClient.getQueryData<ExamMutationResponse>(examQueryKeys.detail(examId));
          const question = cached?.data?.questions?.find((item) => item.id === args.questionId);
          await draft.enqueueOptionPatchBatch(
            entries.map(([optionId, isCorrect]) => {
              const existing = question?.options?.find((item) => item.id === optionId);
              if (existing) {
                patchExamQuestionOption(queryClient, examId, args.questionId, {
                  ...existing,
                  questionId: args.questionId,
                  isCorrect,
                });
              }
              return {
                optionId,
                payload: { isCorrect },
                identity: {
                  kind: 'questionOption' as const,
                  sourceQuestionId: args.questionId,
                  sourceOptionId: optionId,
                  ...(optionId.startsWith('client-o-') ? { clientOptionId: optionId } : {}),
                },
              };
            }),
            { debounced: true },
          );
          return;
        }

        await Promise.all(
          entries.map(([optionId, isCorrect]) =>
            updateOption.mutateAsync({ optionId, payload: { isCorrect } }),
          ),
        );
      },
      deleteOptionAsync: async (optionId: string, questionId?: string) => {
        if (useDraft && draft) {
          if (questionId) {
            removeExamQuestionOption(queryClient, examId, questionId, optionId);
          }
          await draft.enqueueOptionDelete(optionId, questionId
            ? {
                kind: 'questionOption',
                sourceQuestionId: questionId,
                sourceOptionId: optionId,
              }
            : undefined);
          syncDraftInBackground();
          return;
        }
        if (isClientGeneratedId(optionId)) {
          return;
        }
        deleteOption.mutate(optionId);
      },
      reorderQuestionsAsync: async (questionIds: string[]) => {
        if (useDraft && draft) {
          reorderExamDetailQuestions(queryClient, examId, questionIds);
          await draft.enqueueQuestionReorder(questionIds);
          syncDraftInBackground();
          return;
        }
        await reorderQuestions.mutateAsync(questionIds);
      },
      manageSectionMutate: (payload: Parameters<typeof manageExamSection>[1]) => {
        if (useDraft && draft) {
          void (async () => {
            await draft.enqueueSectionManage(payload);
            syncDraftInBackground();
          })();
          return;
        }
        manageSectionDirect.mutate(payload);
      },
      isSectionPending: useDraft ? false : manageSectionDirect.isPending,
      isCreatePending: useDraft ? false : createQuestion.isPending || createOption.isPending,
    };
  }, [
    createOption,
    createQuestion,
    deleteOption,
    deleteQuestion,
    draft,
    examId,
    manageSectionDirect,
    queryClient,
    reorderQuestions,
    updateOption,
    updateQuestion,
  ]);
}