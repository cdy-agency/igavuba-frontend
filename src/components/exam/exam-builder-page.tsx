'use client';



import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useRouter, useSearchParams } from 'next/navigation';

import { ArrowLeft, Loader2 } from 'lucide-react';

import { RoleGuard } from '@/guards/role-guard';

import { UserRole } from '@/types/enum';

import { Button } from '@/components/ui/button';

import { DateTimePicker, toDatetimeLocalValue } from '@/components/ui/date-time-picker';

import { Input } from '@/components/ui/input';

import { Label } from '@/components/ui/label';

import { Switch } from '@/components/ui/switch';

import {

  Select,

  SelectContent,

  SelectItem,

  SelectTrigger,

  SelectValue,

} from '@/components/ui/select';

import TiptapEditor from '@/components/editor/TiptapEditor';

import { ExamManagedQuestionBuilder } from '@/components/exam/exam-managed-question-builder';

import {

  QuizQuestionBuilder,

  createInitialDraftQuestions,

  mapDraftQuestionsToPayload,

  validateDraftQuestions,

} from '@/components/quiz/quiz-question-builder';

import { getCourse, getCourses } from '@/api/course.api';

import { persistExamQuestions } from '@/api/exam.api';
import { setCourseFinalExam } from '@/api/course-final-exam.api';

import type { DraftQuestionValues } from '@/schema/question.schema';

import { quizInfoSchema, quizSettingsFormSchema } from '@/schema/quiz.schema';

import { useCreateExam, useExamDetail, useUpdateExam } from '@/hooks/use-exam';
import { useAuthReady } from '@/hooks/use-auth-ready';
import { useCourseDetail } from '@/hooks/use-courses';
import { ExamCoursePublishButton } from '@/components/exam/exam-course-publish-button';
import { CourseLifecycleStatus } from '@/types/course-status';
import { useDashboardExamCreateLocalDraft } from '@/hooks/use-dashboard-exam-create-local-draft';
import { useAuth } from '@/lib/hooks/use-auth';
import { toast } from '@/lib/toast';
import { useExamBuilderDraft, type ExamBuilderDraftSaveStatus } from '@/hooks/use-exam-builder-draft';
import { ExamDraftSaveStatusBadge } from '@/components/exam/exam-draft-save-status-badge';
import { ExamBuilderDraftProvider } from '@/contexts/exam-builder-draft-context';
import { ExamDraftRecoveryBanner } from '@/components/exam/exam-draft-recovery-banner';

import type { ExamQuestion } from '@/types/exam.types';

import { defaultQuizSettings } from '@/lib/quiz-utils';
import {
  QuizBuilderShell,
  QUIZ_UNLIMITED_ATTEMPTS,
} from '@/components/quiz/quiz-builder-shell';

import {

  buildAssessmentsPath,

  buildCourseBuilderContentPath,

} from '@/lib/course-builder-navigation';

import { getApiErrorMessage } from '@/lib/auth';
import {
  applyRestoredExamMetaToForm,
  buildExamMetaPayloadFromDetail,
  examMetaPayloadsEqual,
} from '@/lib/exam-meta-payload.util';


const EXAM_MANAGER_ROLES = [

  UserRole.SUPER_ADMIN,

  UserRole.INSTITUTION_ADMIN,

  UserRole.LECTURER,

];



type BuilderView = 'builder' | 'settings';



interface ExamBuilderPageProps {

  examId?: string;

}



function ExamBuilderPageContent({ examId }: ExamBuilderPageProps) {

  const router = useRouter();

  const searchParams = useSearchParams();

  const isEditMode = Boolean(examId);



  const presetCourseSlug = searchParams.get('courseSlug');

  const returnTo = searchParams.get('returnTo');

  const fromCourseBuilder = returnTo === 'builder' && Boolean(presetCourseSlug);

  const authReady = useAuthReady();

  const { data: linkedCourse } = useCourseDetail(
    presetCourseSlug ?? '',
    fromCourseBuilder && authReady,
  );



  const [view, setView] = useState<BuilderView>('builder');

  const [isSaving, setIsSaving] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);



  const [title, setTitle] = useState('');

  const [description, setDescription] = useState('');

  const [instructions, setInstructions] = useState('');

  const [courseId, setCourseId] = useState('');

  const [courseSlug, setCourseSlug] = useState(presetCourseSlug ?? '');

  const [courseTitle, setCourseTitle] = useState('');

  const [passingScore, setPassingScore] = useState(70);

  const [maxAttempts, setMaxAttempts] = useState(1);

  const [timeLimitMinutes, setTimeLimitMinutes] = useState('');

  const [availableFrom, setAvailableFrom] = useState('');

  const [availableTo, setAvailableTo] = useState('');

  const [settings, setSettings] = useState(defaultQuizSettings());

  const [isPublished, setIsPublished] = useState(true);

  const [questions, setQuestions] = useState<DraftQuestionValues[]>(createInitialDraftQuestions);

  const addQuestionRef = useRef<(() => void) | null>(null);

  const initializedExamIdRef = useRef<string | null>(null);

  const [courses, setCourses] = useState<Array<{ id: string; title: string; slug: string }>>([]);

  const [isLoadingCourses, setIsLoadingCourses] = useState(false);

  const [isLoadingCoursePrefill, setIsLoadingCoursePrefill] = useState(Boolean(presetCourseSlug));



  const lockCourseSelection = Boolean(presetCourseSlug);



  const { data: examDetail, isLoading: isLoadingExam } = useExamDetail(

    examId ?? '',

    isEditMode,

  );

  const createExamMutation = useCreateExam();

  const updateExamMutation = useUpdateExam(examId ?? '');
  const { user } = useAuth();
  const flushLocalEditsRef = useRef<() => Promise<void>>(async () => undefined);
  const handleExamDraftStatusChange = useCallback((_status: ExamBuilderDraftSaveStatus) => {
    // Background draft sync does not block the header Save button; only handleSave toggles isSaving.
  }, []);

  const examDraft = useExamBuilderDraft({
    enabled: isEditMode && Boolean(examDetail && user?.id),
    userId: user?.id,
    exam: examDetail ?? null,
    standalone: !fromCourseBuilder,
    coursePublished: linkedCourse?.status === CourseLifecycleStatus.PUBLISHED,
    hasUnpublishedChanges: linkedCourse?.hasUnpublishedChanges,
    activeRevisionWorkspaceId: linkedCourse?.activeRevisionWorkspaceId,
    courseId: linkedCourse?.id ?? (courseId || null),
    readOnly: false,
    flushLocalEditsToQueue: () => flushLocalEditsRef.current(),
    onStatusChange: handleExamDraftStatusChange,
  });



  useEffect(() => {

    if (!presetCourseSlug) return;



    setIsLoadingCoursePrefill(true);

    getCourse(presetCourseSlug)

      .then((response) => {

        setCourseId(response.data.id);

        setCourseSlug(response.data.slug);

        setCourseTitle(response.data.title);

      })

      .catch((error) => {

        setFormError(getApiErrorMessage(error, 'Unable to load course.'));

      })

      .finally(() => setIsLoadingCoursePrefill(false));

  }, [presetCourseSlug]);



  useEffect(() => {

    if (!examDetail || !isEditMode || !examId || initializedExamIdRef.current === examId) return;

    initializedExamIdRef.current = examId;



    setTitle(examDetail.assessment.title);

    setDescription(examDetail.assessment.description ?? '');

    setInstructions(examDetail.assessment.instructions ?? '');

    setPassingScore(examDetail.passingScore);

    setMaxAttempts(examDetail.maxAttempts);

    setTimeLimitMinutes(

      examDetail.timeLimitMinutes ? String(examDetail.timeLimitMinutes) : '',

    );

    setAvailableFrom(toDatetimeLocalValue(examDetail.availableFrom));

    setAvailableTo(toDatetimeLocalValue(examDetail.availableTo));

    setSettings(examDetail.assessment.settings ?? defaultQuizSettings());

    setIsPublished(examDetail.assessment.content.isPublished);

  }, [examDetail, examId, isEditMode]);

  const createLocalDraft = useDashboardExamCreateLocalDraft(
    user?.id,
    !isEditMode,
    {
      title,
      description,
      instructions,
      courseId,
      passingScore,
      maxAttempts,
      timeLimitMinutes,
      availableFrom,
      availableTo,
      isPublished,
      questions,
    },
  );

  const [showCreateRecovery, setShowCreateRecovery] = useState(true);

  useEffect(() => {

    if (lockCourseSelection || isEditMode) return;



    setIsLoadingCourses(true);

    getCourses({ page: 1, limit: 100 })

      .then((response) => {

        setCourses(

          response.data.map((course) => ({

            id: course.id,

            title: course.title,

            slug: course.slug,

          })),

        );

      })

      .catch((error) => {

        setFormError(getApiErrorMessage(error, 'Unable to load courses.'));

      })

      .finally(() => setIsLoadingCourses(false));

  }, [lockCourseSelection, isEditMode]);



  const totalMarks = useMemo(() => {

    if (isEditMode) {

      return (

        examDetail?.questions.reduce(

          (sum: number, question: ExamQuestion) => sum + question.points,

          0,

        ) ?? 0

      );

    }

    return questions.reduce((sum, question) => sum + question.points, 0);

  }, [examDetail?.questions, isEditMode, questions]);

  const unlimitedTime = timeLimitMinutes.trim() === '';
  const unlimitedAttempts = maxAttempts >= QUIZ_UNLIMITED_ATTEMPTS;

  const examPublishSyncBlocking =
    isSaving ||
    (examDraft.enabled &&
      (examDraft.saveStatus === 'saving' || examDraft.saveStatus === 'offline'));

  const handleBack = () => {

    if (returnTo === 'builder' && courseSlug) {

      if (examDetail) {

        router.push(

          buildCourseBuilderContentPath({

            courseSlug,

            contentId: examDetail.assessment.contentId,

          }),

        );

        return;

      }



      router.push(`/builder/course/${courseSlug}`);

      return;

    }



    router.push(buildAssessmentsPath('exams'));

  };



  const validateForm = () => {

    const infoResult = quizInfoSchema.safeParse({

      title,

      description,

      courseId,

    });



    if (!infoResult.success) {

      return infoResult.error.issues[0]?.message ?? 'Invalid exam information';

    }



    if (!isEditMode && !courseId) {

      return 'Select the course this exam belongs to.';

    }



    const settingsResult = quizSettingsFormSchema.safeParse({

      passingScore,

      maxAttempts,

      timeLimitMinutes,

      settings,

    });



    if (!settingsResult.success) {

      return settingsResult.error.issues[0]?.message ?? 'Invalid exam settings';

    }



    if (!isEditMode) {

      const questionsResult = validateDraftQuestions(questions);

      if (!questionsResult.success) {

        return questionsResult.message;

      }

    }



    return null;

  };



  const buildExamPayload = () => ({

    title: title.trim() || 'Untitled Exam',

    description: description.trim() || undefined,

    instructions: instructions.trim(),

    passingScore,

    maxAttempts,

    timeLimitMinutes: timeLimitMinutes ? Number(timeLimitMinutes) : undefined,

    availableFrom: availableFrom ? new Date(availableFrom).toISOString() : undefined,

    availableTo: availableTo ? new Date(availableTo).toISOString() : undefined,

    settings,

    isPublished,

  });

  useEffect(() => {
    flushLocalEditsRef.current = async () => {
      if (!examDraft.enabled) return;
      const error = validateForm();
      if (error) {
        throw new Error(error);
      }
      await examDraft.enqueueExamPatch(buildExamPayload(), { debounced: false });
    };
  });

  useEffect(() => {
    if (!examDraft.enabled || !isEditMode || initializedExamIdRef.current !== examId) return;
    examDraft.markUnqueuedLocalEdits();
    const error = validateForm();
    if (error) return;
    const timer = setTimeout(() => {
      const payload = buildExamPayload();
      if (
        examDetail &&
        examMetaPayloadsEqual(payload, buildExamMetaPayloadFromDetail(examDetail))
      ) {
        return;
      }
      void examDraft.enqueueExamPatch(payload, { debounced: true });
    }, 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounced dashboard meta autosave
  }, [
    examDraft.enabled,
    isEditMode,
    examId,
    examDetail,
    title,
    description,
    instructions,
    passingScore,
    maxAttempts,
    timeLimitMinutes,
    availableFrom,
    availableTo,
    settings,
    isPublished,
  ]);

  const handleSave = async () => {

    const error = validateForm();

    if (error) {

      setFormError(error);

      return;

    }



    setFormError(null);

    setIsSaving(true);



    try {

      if (isEditMode && examId) {
        if (examDraft.enabled) {
          const sync = await examDraft.ensureDraftSynced();
          if (!sync.ok) {
            setFormError(sync.message);
            return;
          }
          toast.success('Exam saved.');
        } else {
          await updateExamMutation.mutateAsync(buildExamPayload());
          toast.success('Exam saved.');
        }
        return;
      }



      const createResponse = await createExamMutation.mutateAsync(buildExamPayload());

      const createdExam = createResponse.data;



      await persistExamQuestions(createdExam.id, mapDraftQuestionsToPayload(questions));

      if (courseId) {
        await setCourseFinalExam(courseId, createdExam.assessment.contentId);
      }

      createLocalDraft.clearAfterSuccessfulCreate();

      router.replace(

        `/dashboard/exams/${createdExam.id}/edit?${new URLSearchParams({

          ...(courseSlug ? { courseSlug } : {}),

          ...(returnTo ? { returnTo } : {}),

        }).toString()}`,

      );

    } catch (submitError) {

      setFormError(getApiErrorMessage(submitError, 'Unable to save exam.'));

    } finally {

      setIsSaving(false);

    }

  };



  const isLoading = (isEditMode && isLoadingExam) || isLoadingCoursePrefill;



  if (isLoading) {

    return (

      <div className="flex min-h-[50vh] items-center justify-center">

        <Loader2 className="h-8 w-8 animate-spin text-primary" />

      </div>

    );

  }



  return (
    <div className="mx-auto w-full space-y-4">
      {formError && !formError.toLowerCase().includes('title') ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      ) : null}

      {!isEditMode &&
      createLocalDraft.hasRecoverableDraft &&
      showCreateRecovery &&
      createLocalDraft.hydrated ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p>Unsaved create-form data was found in this browser. Restore it or dismiss to start fresh.</p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setShowCreateRecovery(false);
                createLocalDraft.dismissRecoverableDraft();
              }}
            >
              Dismiss
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                createLocalDraft.applyRecoverableDraft((value) => {
                  setTitle(value.title);
                  setDescription(value.description);
                  setInstructions(value.instructions);
                  setCourseId(value.courseId);
                  setPassingScore(value.passingScore);
                  setMaxAttempts(value.maxAttempts);
                  setTimeLimitMinutes(value.timeLimitMinutes);
                  setAvailableFrom(value.availableFrom);
                  setAvailableTo(value.availableTo);
                  setIsPublished(value.isPublished);
                  setQuestions(value.questions);
                });
                setShowCreateRecovery(false);
              }}
            >
              Restore form
            </Button>
          </div>
        </div>
      ) : null}

      <QuizBuilderShell
        className="px-0"
        view={view}
        onViewChange={setView}
        title={title}
        titlePlaceholder="Untitled exam"
        titleError={formError?.toLowerCase().includes('title') ? formError : null}
        onTitleChange={(value) => {
          setTitle(value);
          if (formError) setFormError(null);
        }}
        timeLimitMinutes={timeLimitMinutes}
        onTimeLimitChange={setTimeLimitMinutes}
        unlimitedTime={unlimitedTime}
        onUnlimitedTimeChange={(checked) => {
          if (checked) setTimeLimitMinutes('');
        }}
        totalMarks={totalMarks}
        passingScore={passingScore}
        onPassingScoreChange={(value) => setPassingScore(value)}
        maxAttempts={unlimitedAttempts ? QUIZ_UNLIMITED_ATTEMPTS : maxAttempts}
        onMaxAttemptsChange={(value) => setMaxAttempts(value)}
        unlimitedAttempts={unlimitedAttempts}
        onUnlimitedAttemptsChange={(checked) => {
          setMaxAttempts(checked ? QUIZ_UNLIMITED_ATTEMPTS : 1);
        }}
        isVisible={isPublished}
        onVisibilityToggle={() => setIsPublished((current) => !current)}
        onAddQuestion={
          isEditMode && examId
            ? () => {
                setView('builder');
                addQuestionRef.current?.();
              }
            : undefined
        }
        onSave={() => void handleSave()}
        saveLabel={isEditMode ? 'Save exam' : 'Create exam'}
        isSaving={isSaving}
        draftSaveStatus={
          isEditMode && examDraft.enabled ? (
            <ExamDraftSaveStatusBadge status={examDraft.saveStatus} />
          ) : null
        }
        stickyTopClassName="top-0"
        appearance="exam"
        leadingActions={
          <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5 px-2 text-xs font-medium" onClick={handleBack}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
        }
        toolbarActions={
          fromCourseBuilder && presetCourseSlug ? (
            <ExamCoursePublishButton
              courseSlug={presetCourseSlug}
              examSyncBlocking={examPublishSyncBlocking}
            />
          ) : null
        }
        builderContent={
          <>
            {isEditMode && examId ? (
              <ExamBuilderDraftProvider value={examDraft.enabled ? examDraft : null}>
                <ExamDraftRecoveryBanner
                  recoveryAvailable={examDraft.recoveryAvailable}
                  saveStatus={examDraft.saveStatus}
                  saveStatusMessage={examDraft.saveStatusMessage}
                  pendingOperationCount={examDraft.pendingOperationCount}
                  onRetrySync={() => examDraft.retrySynchronization()}
                  onRestore={async () => {
                    const meta = await examDraft.restoreLocalDraft();
                    if (meta) {
                      applyRestoredExamMetaToForm(meta, {
                        setTitle,
                        setDescription,
                        setInstructions,
                        setPassingScore,
                        setMaxAttempts,
                        setTimeLimitMinutes,
                        setAvailableFrom,
                        setAvailableTo,
                        setSettings,
                        setIsPublished,
                      });
                    }
                  }}
                  onDismiss={examDraft.dismissRecovery}
                />
                <ExamManagedQuestionBuilder examId={examId} addQuestionRef={addQuestionRef} />
              </ExamBuilderDraftProvider>
            ) : (
              <QuizQuestionBuilder questions={questions} onChange={setQuestions} allowEssayTypes />
            )}
            {!isEditMode ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Choose the course in Settings before creating the exam. From the course builder, the course is filled in automatically.
              </p>
            ) : null}
          </>
        }
        settingsContent={
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="exam-description">Description</Label>
              <Input
                id="exam-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Short description"
              />
            </div>

            <div className="space-y-2">
              <Label>Instructions</Label>
              <TiptapEditor
                name="exam-instructions"
                content={instructions}
                onChange={setInstructions}
                placeholder="Explain how learners should complete this exam."
                compact
                toolbar="minimal"
                allowInserts={false}
                stickyToolbar={false}
              />
            </div>

            {lockCourseSelection ? (
              <div className="space-y-2">
                <Label>Course</Label>
                <Input value={courseTitle || courseSlug} disabled />
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Course</Label>
                <Select
                  value={courseId}
                  onValueChange={(value) => {
                    const selected = courses.find((course) => course.id === value);
                    setCourseId(value);
                    setCourseSlug(selected?.slug ?? '');
                    setCourseTitle(selected?.title ?? '');
                  }}
                  disabled={isLoadingCourses}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={isLoadingCourses ? 'Loading courses...' : 'Select a course'} />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="exam-available-from">Available from</Label>
                <DateTimePicker
                  id="exam-available-from"
                  value={availableFrom}
                  onChange={setAvailableFrom}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="exam-available-to">Available until</Label>
                <DateTimePicker id="exam-available-to" value={availableTo} onChange={setAvailableTo} />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border px-3 py-2">
              <Label htmlFor="exam-published">Published</Label>
              <Switch id="exam-published" checked={isPublished} onCheckedChange={setIsPublished} />
            </div>

            {(
              [
                ['showResults', 'Show results'],
                ['showCorrectAnswers', 'Show correct answers'],
                ['shuffleQuestions', 'Shuffle questions'],
                ['shuffleOptions', 'Shuffle options'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between rounded-md border px-3 py-2">
                <Label htmlFor={`exam-${key}`}>{label}</Label>
                <Switch
                  id={`exam-${key}`}
                  checked={settings[key]}
                  onCheckedChange={(checked) =>
                    setSettings((current) => ({ ...current, [key]: checked }))
                  }
                />
              </div>
            ))}
          </div>
        }
      />
    </div>
  );

}



export function ExamBuilderPage(props: ExamBuilderPageProps) {

  return (

    <RoleGuard allowedRoles={EXAM_MANAGER_ROLES}>

      <Suspense

        fallback={

          <div className="flex min-h-[50vh] items-center justify-center">

            <Loader2 className="h-8 w-8 animate-spin text-primary" />

          </div>

        }

      >

        <ExamBuilderPageContent {...props} />

      </Suspense>

    </RoleGuard>

  );

}


