'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { UpdateExamPayload } from '@/api/exam.api';
import { manageExamSection } from '@/api/exam.api';
import { getRevisionExamCloneMappings } from '@/api/course-revision.api';
import { examQueryKeys } from '@/hooks/use-exam';
import {
  buildExamDraftScope,
  examDraftScopeKey,
  resolveExamDraftRevisionId,
  resolveLogicalExamId,
  type ExamDraftScope,
} from '@/lib/exam-draft-scope';
import { EXAM_DRAFT_KIND, isTextDebouncedDraftKind } from '@/lib/exam-draft-operation-kinds';
import {
  examCloneMappingToQuestionIdMapping,
  findExamCloneMappingForLogicalExam,
  type ExamCloneMappingDto,
} from '@/lib/exam-draft-mapping';
import { parseExamDraftSnapshotData, type ExamDraftSnapshotData } from '@/lib/exam-draft-snapshot-data';
import type { ExamQuestionOperationIdentity } from '@/lib/exam-draft-question-identity';
import {
  ExamDraftStorage,
  isExamDraftRevisionConflict,
  type ExamDraftOperation,
  type ExamDraftSnapshot,
} from '@/lib/exam-draft-storage';
import type { ExamDetail } from '@/types/exam.types';
import type {
  CreateQuestionOptionPayload,
  CreateQuestionPayload,
  UpdateQuestionOptionPayload,
  UpdateQuestionPayload,
} from '@/types/question';
import type { Question } from '@/types/question';
import { mergeQuestionAfterPatchAck } from '@/lib/exam-question-cache-merge';
import { hasNewerPendingQuestionPatch } from '@/lib/exam-draft-pending-question-patch';
import { coalesceIncomingExamDraftOperation } from '@/lib/exam-draft-operation-coalesce';
import { releaseStaleReplayClaims } from '@/lib/exam-draft-stale-replay-claim';
import { claimAndReplayExamDraftOperation, sentQuestionPatchPayload } from '@/lib/exam-draft-replay-single';
import { linkServerQuestionToEditorKey } from '@/lib/exam-question-editor-key';
import { refreshBuilderRevision } from '@/lib/refresh-builder-revision';
import {
  appendExamDetailQuestion,
  patchExamDetailQuestion,
  patchExamQuestionOption,
  preserveExamQuestionsForMetaSave,
  promoteExamDetailClientQuestion,
  promoteExamDetailClientQuestionIdOnly,
  removeExamDetailQuestion,
  removeExamQuestionOption,
  reorderExamDetailQuestions,
} from '@/lib/assessment-query-cache';
import { examMetaPayloadsEqual } from '@/lib/exam-meta-payload.util';
import type { ExamMutationResponse } from '@/types/exam.types';
import { getApiErrorMessage } from '@/lib/auth';
import {
  deriveExamDraftSaveStatus,
  type ExamBuilderDraftSaveStatus,
} from '@/lib/exam-draft-save-status';
import { computeReplaySchedulerDelay } from '@/lib/exam-draft-replay-scheduler';
import {
  examDraftPublicationCoordinator,
  syncExamDraftScopeForPublication,
} from '@/lib/exam-draft-publication';

export type { ExamBuilderDraftSaveStatus };

import {
  MAX_EXAM_DRAFT_REPLAY_ATTEMPTS,
  MAX_EXAM_DRAFT_REPLAY_PASSES,
  nextOperationAfterReplayOutcome,
} from '@/lib/exam-draft-operation-sync';
import {
  PHYSICAL_EXAM_MISMATCH_ERROR,
  reconcileOperationBeforeReplay,
} from '@/lib/exam-draft-replay-errors';

const DEBOUNCE_MS = 600;

function randomId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface UseExamBuilderDraftConfig {
  enabled: boolean;
  userId: string | undefined;
  exam: ExamDetail | null | undefined;
  standalone: boolean;
  coursePublished?: boolean;
  hasUnpublishedChanges?: boolean;
  activeRevisionWorkspaceId?: string | null;
  courseId?: string | null;
  moduleId?: string | null;
  readOnly?: boolean;
  onStatusChange?: (status: ExamBuilderDraftSaveStatus, message?: string) => void;
  /** Optional: enqueue debounced form state before course revision publish. */
  flushLocalEditsToQueue?: () => Promise<void>;
}

export interface ExamBuilderDraftApi {
  enabled: boolean;
  saveStatus: ExamBuilderDraftSaveStatus;
  saveStatusMessage: string | null;
  pendingOperationCount: number;
  physicalExamId: string;
  scope: ExamDraftScope | null;
  recoveryAvailable: boolean;
  retrySynchronization: () => Promise<void>;
  restoreLocalDraft: () => Promise<UpdateExamPayload | null>;
  dismissRecovery: () => Promise<void>;
  enqueueExamPatch: (payload: UpdateExamPayload, options?: { debounced?: boolean }) => Promise<void>;
  enqueueQuestionPatch: (
    questionId: string,
    payload: UpdateQuestionPayload,
    identity?: ExamQuestionOperationIdentity,
    options?: { debounced?: boolean },
  ) => Promise<void>;
  enqueueQuestionCreate: (
    payload: CreateQuestionPayload & { sectionId?: string; createDefaultOptions?: boolean },
  ) => Promise<{ clientQuestionId: string }>;
  enqueueQuestionDelete: (
    questionId: string,
    identity?: ExamQuestionOperationIdentity,
  ) => Promise<void>;
  enqueueQuestionReorder: (questionIds: string[]) => Promise<void>;
  enqueueOptionCreate: (
    questionId: string,
    payload: CreateQuestionOptionPayload,
    identity?: ExamQuestionOperationIdentity,
  ) => Promise<{ clientOptionId: string }>;
  enqueueOptionPatch: (
    optionId: string,
    payload: UpdateQuestionOptionPayload,
    identity?: ExamQuestionOperationIdentity,
    options?: { debounced?: boolean },
  ) => Promise<void>;
  /** Persist multiple option patches, then run replay once (avoids N replay loops). */
  enqueueOptionPatchBatch: (
    items: Array<{
      optionId: string;
      payload: UpdateQuestionOptionPayload;
      identity?: ExamQuestionOperationIdentity;
    }>,
    options?: { debounced?: boolean },
  ) => Promise<void>;
  enqueueOptionDelete: (
    optionId: string,
    identity?: ExamQuestionOperationIdentity,
  ) => Promise<void>;
  enqueueSectionManage: (
    payload: Parameters<typeof manageExamSection>[1],
  ) => Promise<void>;
  restoredMeta: UpdateExamPayload | null;
  applyExamCloneMappings: (mappings: ExamCloneMappingDto[]) => Promise<void>;
  flushReplay: (options?: { silent?: boolean }) => Promise<void>;
  ensureDraftSynced: () => Promise<
    import('@/lib/exam-draft-publication').ExamDraftScopePublicationResult
  >;
  /** Form/meta edits not yet written to IndexedDB (e.g. dashboard debounce before enqueue). */
  markUnqueuedLocalEdits: () => void;
  /** Updated synchronously when draft snapshot client question mappings change. */
  clientQuestionIdToServerIdRef: MutableRefObject<Record<string, string>>;
}

export function useExamBuilderDraft(config: UseExamBuilderDraftConfig): ExamBuilderDraftApi {
  const {
    enabled,
    userId,
    exam,
    standalone,
    coursePublished,
    hasUnpublishedChanges,
    activeRevisionWorkspaceId,
    courseId,
    moduleId,
    readOnly,
    onStatusChange,
    flushLocalEditsToQueue,
  } = config;

  const flushLocalEditsRef = useRef(flushLocalEditsToQueue);
  flushLocalEditsRef.current = flushLocalEditsToQueue;

  const queryClient = useQueryClient();
  const storageRef = useRef<ExamDraftStorage>();
  if (!storageRef.current) {
    storageRef.current = new ExamDraftStorage();
  }
  const storage = storageRef.current;

  const [saveStatus, setSaveStatus] = useState<ExamBuilderDraftSaveStatus>('saved');
  const [saveStatusMessage, setSaveStatusMessage] = useState<string | null>(null);
  const [pendingOperationCount, setPendingOperationCount] = useState(0);
  const [recoveryAvailable, setRecoveryAvailable] = useState(false);
  const [recoveryDismissed, setRecoveryDismissed] = useState(false);
  const [restoredMeta, setRestoredMeta] = useState<UpdateExamPayload | null>(null);

  const localRevisionRef = useRef(0);
  const replayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retrySchedulerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scopeGenerationRef = useRef(0);
  const autoSyncScopeKeyRef = useRef<string | null>(null);
  const runReplayLoopRef = useRef<(options?: { silent?: boolean }) => Promise<void>>(async () => {});
  const debouncedReplayScheduledRef = useRef(false);
  const persistInFlightRef = useRef(0);
  const persistChainRef = useRef(Promise.resolve());
  const replayingRef = useRef(false);
  const replayAgainAfterCurrentRef = useRef(false);
  const silentReplayRef = useRef(false);
  const scopeRef = useRef<ExamDraftScope | null>(null);
  const physicalExamIdRef = useRef('');
  const snapshotDataRef = useRef<ExamDraftSnapshotData>({});
  const clientQuestionIdToServerIdRef = useRef<Record<string, string>>({});
  const revisionPointerRef = useRef<{ examId: string; revisionId: string } | null>(null);

  const syncClientQuestionIdToServerIdRef = useCallback((data: ExamDraftSnapshotData) => {
    const maps = data.clientQuestionIdToServerId ?? {};
    clientQuestionIdToServerIdRef.current = maps;
    for (const [clientQuestionId, serverQuestionId] of Object.entries(maps)) {
      linkServerQuestionToEditorKey(clientQuestionId, serverQuestionId);
    }
  }, []);

  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;

  const setStatus = useCallback((status: ExamBuilderDraftSaveStatus, message?: string | null) => {
    setSaveStatus(status);
    if (message !== undefined) {
      setSaveStatusMessage(message);
    }
    onStatusChangeRef.current?.(status, message ?? undefined);
  }, []);

  const clearRetryScheduler = useCallback(() => {
    if (retrySchedulerTimerRef.current) {
      clearTimeout(retrySchedulerTimerRef.current);
      retrySchedulerTimerRef.current = null;
    }
  }, []);

  const scope = useMemo(() => {
    if (!enabled || !userId || !exam) return null;
    const revisionId = resolveExamDraftRevisionId({
      standalone,
      coursePublished,
      hasUnpublishedChanges,
      activeRevisionWorkspaceId,
    });
    return buildExamDraftScope({
      userId,
      logicalExamId: resolveLogicalExamId(exam),
      revisionId,
    });
  }, [
    enabled,
    userId,
    exam,
    standalone,
    coursePublished,
    hasUnpublishedChanges,
    activeRevisionWorkspaceId,
  ]);

  physicalExamIdRef.current = exam?.id ?? '';
  scopeRef.current = scope;

  const isActive = Boolean(enabled && !readOnly && scope && exam?.id);

  const persistEnqueue = useCallback(
    async (operation: Omit<ExamDraftOperation, 'scope' | 'physicalExamId' | 'sequence' | 'createdAt' | 'attempts' | 'nextAttemptAt' | 'status'>) => {
      const currentScope = scopeRef.current;
      const physicalExamId = physicalExamIdRef.current;
      if (!currentScope || !physicalExamId) {
        throw new Error('Exam draft scope is not ready');
      }

      const persistOnce = async (allowRevisionRetry: boolean) => {
        const storedDraft = await storage.readDraft(currentScope);
        const nextRevision = (storedDraft?.localRevision ?? 0) + 1;

        const snapshot: ExamDraftSnapshot = {
          scope: currentScope,
          physicalExamId,
          baseVersion: null,
          localRevision: nextRevision,
          updatedAt: Date.now(),
          data: snapshotDataRef.current,
        };

        const fullOperation: ExamDraftOperation = {
          ...operation,
          scope: currentScope,
          physicalExamId,
          sequence: nextRevision,
          createdAt: Date.now(),
          attempts: 0,
          nextAttemptAt: 0,
          status: 'pending',
        };

        const pending = await storage.listOperations(currentScope);
        const coalesce = coalesceIncomingExamDraftOperation(pending, fullOperation, {
          clientQuestionIdToServerId: snapshotDataRef.current.clientQuestionIdToServerId ?? {},
          clientOptionIdToServerId: snapshotDataRef.current.clientOptionIdToServerId ?? {},
          replayLeaseOperationId: null,
        });

        try {
          if (coalesce) {
            const coalescedSnapshot: ExamDraftSnapshot = {
              ...snapshot,
              localRevision: nextRevision,
              updatedAt: Date.now(),
            };
            try {
              await storage.saveCoalescedOperationUpdate(coalescedSnapshot, {
                ...coalesce.target,
                payload: coalesce.mergedPayload,
                createdAt: Date.now(),
              });
            } catch (coalesceError) {
              if (isExamDraftRevisionConflict(coalesceError)) {
                throw coalesceError;
              }
              await storage.saveChange(snapshot, { ...fullOperation, payloadEpoch: 1 });
            }
          } else {
            await storage.saveChange(snapshot, { ...fullOperation, payloadEpoch: 1 });
          }
        } catch (error) {
          if (allowRevisionRetry && isExamDraftRevisionConflict(error)) {
            const fresh = await storage.readDraft(currentScope);
            localRevisionRef.current = fresh?.localRevision ?? 0;
            await persistOnce(false);
            return;
          }
          const fresh = await storage.readDraft(currentScope);
          localRevisionRef.current = fresh?.localRevision ?? localRevisionRef.current;
          throw error;
        }

        localRevisionRef.current = nextRevision;
      };

      const runPersist = async () => {
        persistInFlightRef.current += 1;
        try {
          await persistOnce(true);
        } finally {
          persistInFlightRef.current -= 1;
        }
        setStatus('editing');
      };

      const chained = persistChainRef.current.then(runPersist, runPersist);
      persistChainRef.current = chained.catch(() => undefined);
      await chained;
    },
    [setStatus, storage],
  );

  const scheduleRetryFromOperations = useCallback(
    async (operations?: ExamDraftOperation[]) => {
      clearRetryScheduler();
      const currentScope = scopeRef.current;
      if (!isActive || !currentScope) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      const scopeGen = scopeGenerationRef.current;
      const ops = operations ?? (await storage.listOperations(currentScope));
      if (scopeGenerationRef.current !== scopeGen) return;

      const delay = computeReplaySchedulerDelay(ops);
      if (delay === null) return;

      retrySchedulerTimerRef.current = setTimeout(() => {
        retrySchedulerTimerRef.current = null;
        if (scopeGenerationRef.current !== scopeGen) return;
        void runReplayLoopRef.current({ silent: true });
      }, delay);
    },
    [clearRetryScheduler, isActive, storage],
  );

  const applyDerivedStatus = useCallback(
    async (browserOffline: boolean) => {
      const currentScope = scopeRef.current;
      if (!currentScope) return;
      const remaining = await storage.listOperations(currentScope);
      setPendingOperationCount(remaining.length);
      if (debouncedReplayScheduledRef.current && !replayTimerRef.current) {
        debouncedReplayScheduledRef.current = false;
      }
      const next = deriveExamDraftSaveStatus({
        remainingOps: remaining,
        debouncedReplayScheduled: debouncedReplayScheduledRef.current,
        persistInFlight: persistInFlightRef.current > 0,
        replayInFlight: replayingRef.current,
        browserOffline,
      });
      if (next === 'stuck') {
        setStatus(next, null);
      } else if (next === 'failed') {
        const failed = remaining.find((op) => op.status === 'failed');
        setStatus(next, failed?.error ?? null);
      } else if (next === 'conflict') {
        const conflicted = remaining.find((op) => op.status === 'conflict');
        setStatus(next, conflicted?.error ?? null);
      } else {
        setStatus(next, null);
      }
      void scheduleRetryFromOperations(remaining);
    },
    [scheduleRetryFromOperations, setStatus, storage],
  );

  const cancelPendingClientCreates = useCallback(
    async (
      currentScope: ExamDraftScope,
      ids: { clientOptionId?: string; clientQuestionId?: string },
    ) => {
      if (!ids.clientOptionId && !ids.clientQuestionId) return;
      const ops = await storage.listOperations(currentScope);
      for (const op of ops) {
        if (ids.clientOptionId && op.kind === EXAM_DRAFT_KIND.optionCreate) {
          const payload = op.payload as { clientOptionId?: string };
          if (payload.clientOptionId === ids.clientOptionId) {
            await storage.acknowledgeOperation(currentScope, op.id);
          }
        }
        if (ids.clientQuestionId && op.kind === EXAM_DRAFT_KIND.questionCreate) {
          const payload = op.payload as { clientQuestionId?: string };
          if (payload.clientQuestionId === ids.clientQuestionId) {
            await storage.acknowledgeOperation(currentScope, op.id);
          }
        }
      }
    },
    [storage],
  );

  const runReplayLoop = useCallback(async (options?: { silent?: boolean }) => {
    if (!isActive) return;
    if (replayingRef.current) {
      replayAgainAfterCurrentRef.current = true;
      return;
    }
    const currentScope = scopeRef.current;
    const physicalExamId = physicalExamIdRef.current;
    if (!currentScope || !physicalExamId) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline', 'Changes saved locally; will sync when back online.');
      return;
    }

    const silent = options?.silent ?? false;
    replayingRef.current = true;
    silentReplayRef.current = silent;
    if (!silent) {
      setStatus('saving');
    }

    try {
      await releaseStaleReplayClaims(storage, currentScope);
      const snapshotData = snapshotDataRef.current;
      let shouldRefreshExamDetail = false;
      let anyAcked = false;

      let continuePasses = true;
      for (let pass = 0; pass < MAX_EXAM_DRAFT_REPLAY_PASSES && continuePasses; pass += 1) {
        continuePasses = false;
        const pending = await storage.listOperations(currentScope);

        for (const rawOperation of pending) {
          if (
            rawOperation.status === 'conflict' &&
            rawOperation.error?.includes(PHYSICAL_EXAM_MISMATCH_ERROR)
          ) {
            setStatus('conflict', rawOperation.error);
            continue;
          }

          let operation = reconcileOperationBeforeReplay(rawOperation);
          if (operation !== rawOperation) {
            await storage.updateOperation(operation);
            continuePasses = true;
          }

          if (operation.status === 'conflict') {
            setStatus('conflict', operation.error ?? 'Some changes could not be applied.');
            continue;
          }
          if (operation.nextAttemptAt > Date.now()) {
            continue;
          }

          const claimedReplay = await claimAndReplayExamDraftOperation(
            storage,
            currentScope,
            physicalExamId,
            operation.id,
            snapshotData,
          );
          if (!claimedReplay.ok) {
            if (claimedReplay.claimReason === 'in_flight') {
              continuePasses = true;
            }
            continue;
          }

          const { claim, replay: result } = claimedReplay;
          const sentPayload = claim.claimedPayload;
          const claimedEpoch = claim.claimedEpoch;
          const claimedOperation = claim.operation;

          const persistence = nextOperationAfterReplayOutcome(claimedOperation, result.outcome, {
            maxAttempts: MAX_EXAM_DRAFT_REPLAY_ATTEMPTS,
            integrityConflict: result.integrityConflict,
            failedMessage: result.failedMessage,
            transportError: result.transportError,
          });

          if (persistence.type === 'ack') {
            const ackCommitted = await storage.acknowledgeOperationIfClaimMatches(
              currentScope,
              operation.id,
              claimedEpoch,
            );
            if (ackCommitted !== 'deleted') {
              continuePasses = true;
              continue;
            }
            anyAcked = true;
            continuePasses = true;
            if (result.cancelPendingClientOptionId || result.cancelPendingClientQuestionId) {
              await cancelPendingClientCreates(currentScope, {
                clientOptionId: result.cancelPendingClientOptionId,
                clientQuestionId: result.cancelPendingClientQuestionId,
              });
            }
            if (result.createIds?.clientQuestionId && result.createIds.questionId) {
              snapshotData.clientQuestionIdToServerId = {
                ...(snapshotData.clientQuestionIdToServerId ?? {}),
                [result.createIds.clientQuestionId]: result.createIds.questionId,
              };
              syncClientQuestionIdToServerIdRef(snapshotData);
              linkServerQuestionToEditorKey(
                result.createIds.clientQuestionId,
                result.createIds.questionId,
              );
            }
            if (result.createIds?.clientOptionId && result.createIds.optionId) {
              snapshotData.clientOptionIdToServerId = {
                ...(snapshotData.clientOptionIdToServerId ?? {}),
                [result.createIds.clientOptionId]: result.createIds.optionId,
              };
            }
            snapshotDataRef.current = snapshotData;
            await storage.patchDraftSnapshot(currentScope, {
              physicalExamId,
              data: snapshotData,
            });
            if (result.examMutationResponse) {
              queryClient.setQueryData<ExamMutationResponse>(
                examQueryKeys.detail(physicalExamId),
                (previous: ExamMutationResponse | undefined) =>
                  result.replaceExamDetail || !previous
                    ? result.examMutationResponse!
                    : preserveExamQuestionsForMetaSave(previous, result.examMutationResponse!),
              );
              snapshotDataRef.current = {
                ...snapshotDataRef.current,
                meta: operation.payload as UpdateExamPayload,
              };
            } else if (
              result.createIds?.clientQuestionId &&
              result.createIds.questionId &&
              !result.createdQuestion
            ) {
              promoteExamDetailClientQuestionIdOnly(
                queryClient,
                physicalExamId,
                result.createIds.clientQuestionId,
                result.createIds.questionId,
              );
            } else if (result.createdQuestion && result.createIds?.clientQuestionId) {
              promoteExamDetailClientQuestion(
                queryClient,
                physicalExamId,
                result.createIds.clientQuestionId,
                result.createdQuestion,
              );
            } else if (result.createdQuestion) {
              appendExamDetailQuestion(queryClient, physicalExamId, result.createdQuestion);
            } else if (result.patchedQuestion) {
              const { questionId, data } = result.patchedQuestion;
              const maps = snapshotData.clientQuestionIdToServerId ?? {};
              const pendingNow = await storage.listOperations(currentScope);
              const newerPending = hasNewerPendingQuestionPatch(
                pendingNow,
                claimedOperation,
                questionId,
                maps,
              );
              if (!newerPending) {
                const cached = queryClient.getQueryData<ExamMutationResponse>(
                  examQueryKeys.detail(physicalExamId),
                );
                const questions = (cached?.data?.questions ?? []) as Question[];
                const existing = questions.find((item) => item.id === questionId);
                const patchPayload = sentQuestionPatchPayload(sentPayload);
                if (existing) {
                  patchExamDetailQuestion(
                    queryClient,
                    physicalExamId,
                    mergeQuestionAfterPatchAck(existing, data, patchPayload),
                  );
                } else {
                  patchExamDetailQuestion(queryClient, physicalExamId, {
                    ...data,
                    id: questionId,
                  });
                }
              }
            } else if (result.createdOption) {
              patchExamQuestionOption(
                queryClient,
                physicalExamId,
                result.createdOption.questionId,
                result.createdOption,
              );
            } else if (result.deletedQuestionId) {
              removeExamDetailQuestion(queryClient, physicalExamId, result.deletedQuestionId);
            } else if (result.deletedOption) {
              removeExamQuestionOption(
                queryClient,
                physicalExamId,
                result.deletedOption.questionId,
                result.deletedOption.optionId,
              );
            } else if (result.reorderedQuestionIds) {
              reorderExamDetailQuestions(queryClient, physicalExamId, result.reorderedQuestionIds);
            } else if (result.patchedOption?.questionId) {
              const { questionId, optionId, payload: optionPatch } = result.patchedOption;
              const cached = queryClient.getQueryData<ExamMutationResponse>(
                examQueryKeys.detail(physicalExamId),
              );
              const question = cached?.data?.questions?.find((item) => item.id === questionId);
              const existing = question?.options?.find((item) => item.id === optionId);
              if (existing) {
                patchExamQuestionOption(queryClient, physicalExamId, questionId, {
                  ...existing,
                  questionId,
                  text: optionPatch.text ?? existing.text,
                  isCorrect: optionPatch.isCorrect ?? existing.isCorrect ?? false,
                  order: optionPatch.order ?? existing.order,
                });
              }
            } else {
              shouldRefreshExamDetail = true;
            }
            continue;
          }

          await storage.releaseOperationReplayClaim(currentScope, operation.id, claimedEpoch);

          if (persistence.type === 'defer') {
            await storage.updateOperation(persistence.operation);
            continuePasses = true;
            continue;
          }

          if (persistence.type === 'conflict') {
            await storage.updateOperation(persistence.operation);
            if (persistence.integrity) {
              setStatus('conflict', 'A local change conflicts with the server copy.');
            }
            continue;
          }

          if (persistence.type === 'failed') {
            await storage.updateOperation(persistence.operation);
            setStatus('failed', 'Some changes failed to sync.');
            continue;
          }

          await storage.updateOperation(persistence.operation);
          setStatus('reconnecting', persistence.userMessage ?? 'Retrying sync…');
        }
      }

      if (shouldRefreshExamDetail) {
        void queryClient.invalidateQueries({ queryKey: examQueryKeys.detail(physicalExamId) });
        refreshBuilderRevision(queryClient);
        if (moduleId) {
          void queryClient.invalidateQueries({ queryKey: ['module-contents', moduleId] });
        }
      } else if (anyAcked) {
        refreshBuilderRevision(queryClient);
      }

    } catch (error) {
      setStatus('failed', getApiErrorMessage(error, 'Unable to sync exam draft.'));
    } finally {
      replayingRef.current = false;
      silentReplayRef.current = false;
      const browserOffline = typeof navigator !== 'undefined' && !navigator.onLine;
      await applyDerivedStatus(browserOffline);
      if (replayAgainAfterCurrentRef.current) {
        replayAgainAfterCurrentRef.current = false;
        void runReplayLoopRef.current({ silent: true });
      }
    }
  }, [
    applyDerivedStatus,
    cancelPendingClientCreates,
    isActive,
    moduleId,
    queryClient,
    scheduleRetryFromOperations,
    setStatus,
    storage,
    syncClientQuestionIdToServerIdRef,
  ]);

  runReplayLoopRef.current = runReplayLoop;

  const scheduleReplay = useCallback(
    (debounced: boolean) => {
      if (replayTimerRef.current) {
        clearTimeout(replayTimerRef.current);
      }
      if (!debounced) {
        debouncedReplayScheduledRef.current = false;
        void runReplayLoop({ silent: true });
        return;
      }
      debouncedReplayScheduledRef.current = true;
      setStatus('editing');
      replayTimerRef.current = setTimeout(() => {
        debouncedReplayScheduledRef.current = false;
        replayTimerRef.current = null;
        void runReplayLoop({ silent: true });
      }, DEBOUNCE_MS);
    },
    [runReplayLoop],
  );

  useEffect(() => {
    scopeGenerationRef.current += 1;
    clearRetryScheduler();
    autoSyncScopeKeyRef.current = null;
    persistChainRef.current = Promise.resolve();
  }, [scope, clearRetryScheduler]);

  useEffect(() => {
    if (!isActive || !scope || !exam || !userId) return;

    const scopeKey = examDraftScopeKey(scope);
    let cancelled = false;

    void (async () => {
      const existing = await storage.readDraft(scope);
      if (cancelled) return;

      if (existing) {
        localRevisionRef.current = existing.localRevision;
        snapshotDataRef.current = parseExamDraftSnapshotData(existing.data);
        syncClientQuestionIdToServerIdRef(snapshotDataRef.current);
        const pending = await storage.listOperations(scope);
        setPendingOperationCount(pending.length);
        if (existing.localRevision > 0 && !recoveryDismissed && pending.length > 0) {
          setRecoveryAvailable(true);
          setRestoredMeta(snapshotDataRef.current.meta ?? null);
        }
        if (pending.length > 0 && autoSyncScopeKeyRef.current !== scopeKey) {
          autoSyncScopeKeyRef.current = scopeKey;
          void runReplayLoopRef.current({ silent: true });
        } else {
          await applyDerivedStatus(typeof navigator !== 'undefined' && !navigator.onLine);
        }
      } else {
        localRevisionRef.current = 0;
        snapshotDataRef.current = {};
        syncClientQuestionIdToServerIdRef(snapshotDataRef.current);
        setPendingOperationCount(0);
        await applyDerivedStatus(typeof navigator !== 'undefined' && !navigator.onLine);
      }
    })();

    return () => {
      cancelled = true;
      if (autoSyncScopeKeyRef.current === scopeKey) {
        autoSyncScopeKeyRef.current = null;
      }
    };
  }, [applyDerivedStatus, exam?.id, isActive, recoveryDismissed, scope, storage, userId]);

  useEffect(() => {
    if (!isActive || !scope) return;
    const intervalMs = 45_000;
    const tick = () => {
      void (async () => {
        const currentScope = scopeRef.current;
        if (!currentScope) return;
        const remaining = await storage.listOperations(currentScope);
        if (remaining.length === 0) {
          await applyDerivedStatus(typeof navigator !== 'undefined' && !navigator.onLine);
          return;
        }
        await releaseStaleReplayClaims(storage, currentScope);
        void runReplayLoopRef.current({ silent: true });
      })();
    };
    const interval = setInterval(tick, intervalMs);
    return () => clearInterval(interval);
  }, [applyDerivedStatus, isActive, scope, storage]);

  useEffect(() => {
    if (!isActive || !scope || !exam || !userId) return;
    const pointer = revisionPointerRef.current;
    const logicalExamId = resolveLogicalExamId(exam);

    if (
      pointer &&
      (pointer.examId !== exam.id || pointer.revisionId !== scope.revisionId)
    ) {
      const sourceScope = buildExamDraftScope({
        userId,
        logicalExamId,
        revisionId: pointer.revisionId as ExamDraftScope['revisionId'],
      });
      void (async () => {
        try {
          await storage.transitionRevision(sourceScope, scope, {
            physicalExamId: exam.id,
          });
          const migrated = await storage.readDraft(scope);
          if (migrated) {
            localRevisionRef.current = migrated.localRevision;
            snapshotDataRef.current = parseExamDraftSnapshotData(migrated.data);
            syncClientQuestionIdToServerIdRef(snapshotDataRef.current);
          }
        } catch {
          // Conflicting target draft — replay may surface conflicts.
        }
        void runReplayLoop({ silent: true });
      })();
    }

    revisionPointerRef.current = { examId: exam.id, revisionId: scope.revisionId };
  }, [exam, isActive, runReplayLoop, scope, storage, userId]);

  useEffect(() => {
    const handleOnline = () => {
      void runReplayLoop({ silent: true });
    };
    const handleOffline = () => setStatus('offline');
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [runReplayLoop, setStatus]);

  const ensureDraftSynced = useCallback(async () => {
    if (!isActive || !scope || !exam) {
      return { ok: true as const, physicalExamId: exam?.id ?? '' };
    }
    if (replayTimerRef.current) {
      clearTimeout(replayTimerRef.current);
      replayTimerRef.current = null;
    }
    debouncedReplayScheduledRef.current = false;
    if (flushLocalEditsRef.current) {
      await flushLocalEditsRef.current();
    }
    await runReplayLoop({ silent: true });
    return syncExamDraftScopeForPublication({
      browserOffline: typeof navigator !== 'undefined' && !navigator.onLine,
      debouncedReplayScheduled: debouncedReplayScheduledRef.current,
      persistInFlight: () => persistInFlightRef.current > 0,
      replayInFlight: () => replayingRef.current,
      clearDebouncedReplay: () => {
        if (replayTimerRef.current) {
          clearTimeout(replayTimerRef.current);
          replayTimerRef.current = null;
        }
        debouncedReplayScheduledRef.current = false;
      },
      flushReplay: runReplayLoop,
      listOperations: () => storage.listOperations(scope),
      physicalExamId: physicalExamIdRef.current,
      expectedPhysicalExamId: exam.id,
    });
  }, [exam, isActive, runReplayLoop, scope, storage]);

  useEffect(() => {
    return () => {
      if (replayTimerRef.current) clearTimeout(replayTimerRef.current);
      clearRetryScheduler();
      void runReplayLoopRef.current({ silent: true });
    };
  }, [clearRetryScheduler]);

  useEffect(() => {
    if (!isActive || !scope || !exam) return;
    const logicalExamId = resolveLogicalExamId(exam);
    const syncScopeForPublication = async () =>
      syncExamDraftScopeForPublication({
        browserOffline: typeof navigator !== 'undefined' && !navigator.onLine,
        debouncedReplayScheduled: debouncedReplayScheduledRef.current,
        persistInFlight: () => persistInFlightRef.current > 0,
        replayInFlight: () => replayingRef.current,
        clearDebouncedReplay: () => {
          if (replayTimerRef.current) {
            clearTimeout(replayTimerRef.current);
            replayTimerRef.current = null;
          }
          debouncedReplayScheduledRef.current = false;
        },
        flushReplay: runReplayLoop,
        listOperations: () => storage.listOperations(scopeRef.current!),
        physicalExamId: physicalExamIdRef.current,
        expectedPhysicalExamId: exam.id,
      });

    return examDraftPublicationCoordinator.register({
      logicalExamId,
      flushLocalEditsToQueue: async () => {
        if (flushLocalEditsRef.current) {
          await flushLocalEditsRef.current();
        }
      },
      syncScopeForPublication,
    });
  }, [exam, isActive, runReplayLoop, scope, storage]);

  const applyExamCloneMappings = useCallback(
    async (mappings: ExamCloneMappingDto[]) => {
      if (!exam || !scope) return;
      const match = findExamCloneMappingForLogicalExam(
        mappings,
        resolveLogicalExamId(exam),
        exam.id,
      );
      if (!match) return;
      const applyMapping = (entry: ExamCloneMappingDto) => {
        if (entry.identityComplete === false) {
          snapshotDataRef.current.revisionIdMapping = null;
          snapshotDataRef.current.revisionIdentityComplete = false;
          return;
        }
        snapshotDataRef.current.revisionIdMapping =
          examCloneMappingToQuestionIdMapping(entry);
        snapshotDataRef.current.revisionIdentityComplete = true;
      };
      applyMapping(match);
      if (courseId && hasUnpublishedChanges) {
        try {
          const response = await getRevisionExamCloneMappings(courseId);
          const remote = response.data?.examCloneMappings ?? mappings;
          const refreshed = findExamCloneMappingForLogicalExam(
            remote,
            resolveLogicalExamId(exam),
            exam.id,
          );
          if (refreshed) {
            applyMapping(refreshed);
          }
        } catch {
          // Keep mappings from start-revision payload.
        }
      }
      void runReplayLoop({ silent: true });
    },
    [courseId, exam, hasUnpublishedChanges, runReplayLoop, scope],
  );

  const enqueue = useCallback(
    async (
      kind: string,
      entityId: string,
      payload: unknown,
      identity?: ExamQuestionOperationIdentity,
      debounced = false,
    ) => {
      if (!isActive) return;
      await persistEnqueue({
        id: randomId('exam-op'),
        entityId,
        kind,
        payload,
        questionIdentity: identity,
      });
      scheduleReplay(debounced);
    },
    [isActive, persistEnqueue, scheduleReplay],
  );

  return {
    enabled: isActive,
    saveStatus,
    saveStatusMessage,
    pendingOperationCount,
    retrySynchronization: async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setStatus('offline', 'Changes saved locally; will sync when back online.');
        return;
      }
      await runReplayLoop({ silent: false });
    },
    physicalExamId: exam?.id ?? '',
    scope,
    recoveryAvailable: recoveryAvailable && !recoveryDismissed,
    restoredMeta,
    restoreLocalDraft: async () => {
      const currentScope = scopeRef.current;
      if (!currentScope || !isActive) return null;

      const existing = await storage.readDraft(currentScope);
      if (existing) {
        localRevisionRef.current = existing.localRevision;
        snapshotDataRef.current = parseExamDraftSnapshotData(existing.data);
        syncClientQuestionIdToServerIdRef(snapshotDataRef.current);
      }

      const meta = snapshotDataRef.current.meta ?? null;
      setRestoredMeta(meta);
      setRecoveryDismissed(true);
      setRecoveryAvailable(false);
      setStatus('editing');
      void runReplayLoop({ silent: true });
      return meta;
    },
    dismissRecovery: async () => {
      setRecoveryDismissed(true);
      setRecoveryAvailable(false);
      const currentScope = scopeRef.current;
      if (currentScope) {
        await storage.clearOperationsForScope(currentScope);
      }
      await applyDerivedStatus(
        typeof navigator !== 'undefined' && !navigator.onLine,
      );
    },
    enqueueExamPatch: async (payload, options) => {
      const currentMeta = snapshotDataRef.current.meta;
      if (currentMeta && examMetaPayloadsEqual(currentMeta, payload)) {
        return;
      }
      snapshotDataRef.current = { ...snapshotDataRef.current, meta: payload };
      await enqueue(EXAM_DRAFT_KIND.examPatch, exam?.id ?? '', payload, undefined, options?.debounced ?? true);
    },
    enqueueQuestionPatch: async (questionId, payload, identity, options) => {
      await enqueue(
        EXAM_DRAFT_KIND.questionPatch,
        questionId,
        payload,
        identity ?? { kind: 'question', sourceQuestionId: questionId },
        options?.debounced ?? true,
      );
    },
    enqueueQuestionCreate: async (payload) => {
      const clientQuestionId = randomId('client-q');
      await enqueue(
        EXAM_DRAFT_KIND.questionCreate,
        clientQuestionId,
        { ...payload, clientQuestionId },
        { kind: 'question', sourceQuestionId: clientQuestionId, clientQuestionId },
        false,
      );
      return { clientQuestionId };
    },
    enqueueQuestionDelete: async (questionId, identity) => {
      await enqueue(
        EXAM_DRAFT_KIND.questionDelete,
        questionId,
        {},
        identity ?? { kind: 'question', sourceQuestionId: questionId },
        false,
      );
    },
    enqueueQuestionReorder: async (questionIds) => {
      await enqueue(EXAM_DRAFT_KIND.questionReorder, exam?.id ?? '', questionIds, undefined, false);
    },
    enqueueOptionCreate: async (questionId, payload, identity) => {
      const clientOptionId = randomId('client-o');
      await enqueue(
        EXAM_DRAFT_KIND.optionCreate,
        clientOptionId,
        { ...payload, questionId, clientOptionId },
        identity ?? {
          kind: 'questionOption',
          sourceQuestionId: questionId,
          clientOptionId,
        },
        false,
      );
      return { clientOptionId };
    },
    enqueueOptionPatch: async (optionId, payload, identity, options) => {
      await enqueue(
        EXAM_DRAFT_KIND.optionPatch,
        optionId,
        payload,
        identity,
        options?.debounced ?? true,
      );
    },
    enqueueOptionPatchBatch: async (items, options) => {
      if (!isActive || items.length === 0) return;
      for (const item of items) {
        await persistEnqueue({
          id: randomId('exam-op'),
          entityId: item.optionId,
          kind: EXAM_DRAFT_KIND.optionPatch,
          payload: item.payload,
          questionIdentity: item.identity,
        });
      }
      scheduleReplay(options?.debounced ?? false);
      await applyDerivedStatus(typeof navigator !== 'undefined' && !navigator.onLine);
    },
    enqueueOptionDelete: async (optionId, identity) => {
      await enqueue(EXAM_DRAFT_KIND.optionDelete, optionId, {}, identity, false);
    },
    enqueueSectionManage: async (payload) => {
      await enqueue(EXAM_DRAFT_KIND.sectionManage, exam?.id ?? '', payload, undefined, false);
    },
    applyExamCloneMappings,
    flushReplay: runReplayLoop,
    ensureDraftSynced,
    markUnqueuedLocalEdits: () => setStatus('editing'),
    clientQuestionIdToServerIdRef,
  };
}

export function examDraftDebounced(kind: string): boolean {
  return isTextDebouncedDraftKind(kind as (typeof EXAM_DRAFT_KIND)[keyof typeof EXAM_DRAFT_KIND]);
}