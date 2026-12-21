'use client';

import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  FileText,
  File,
  FilePenLine,
  ListChecks,
  PlaySquare,
  ChevronUp,
  CheckCircle2,
  Circle,
  Award,
  Lock,
  FileBadge2,
} from 'lucide-react';
import { ContentType } from '@/types/content';
import type { LessonItem, ModuleItem } from '@/types/learning';
import { CurriculumSkeleton } from '@/components/learn/learner-skeleton';

type Props = {
  modules: (ModuleItem & { locked?: boolean })[];
  onToggleModule: (id: string) => void;
  selectedLesson?: LessonItem | null;
  onSelectLesson: (lesson: LessonItem) => void;
  courseLockedEnabled?: boolean;
  onBlockedLessonSelect?: () => void;
  onPaymentLockedLessonSelect?: () => void;
  isPreviewAccess?: boolean;
  hasPendingPayment?: boolean;
  fetchingModules?: Record<string, boolean>;

  courseCompleted: boolean;
  courseEligible: boolean;
  onCourseCompletionClick: () => void;
  finalExamLesson?: LessonItem | null;
  onSelectFinalExam?: () => void;
  moduleLessonsComplete?: boolean;
  finalExamPaymentLocked?: boolean;
};

const getContentIcon = (type: string) => {
  switch (String(type).toUpperCase()) {
    case ContentType.TEXT:
      return <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />;
    case ContentType.VIDEO:
      return <PlaySquare className="h-4 w-4 text-sky-600 dark:text-sky-400" />;
    case ContentType.DOCUMENT:
      return <File className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
    case ContentType.QUIZ:
      return <ListChecks className="h-4 w-4 text-amber-700 dark:text-amber-400" />;
    case ContentType.ASSIGNMENT:
      return <FilePenLine className="h-4 w-4 text-violet-600 dark:text-violet-400" />;
    case ContentType.EXAM:
      return <FileBadge2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />;
    default:
      return <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-gray-500 dark:text-gray-400" />;
  }
};

const getContentTypeLabel = (type: string) => {
  switch (String(type).toUpperCase()) {
    case ContentType.VIDEO:
      return 'Video';
    case ContentType.TEXT:
      return 'Text Content';
    case ContentType.DOCUMENT:
      return 'Document';
    case ContentType.QUIZ:
      return 'Quiz';
    case ContentType.ASSIGNMENT:
      return 'Assignment';
    case ContentType.EXAM:
      return 'Exam';
    default:
      return 'Lesson';
  }
};

const getProgress = (lessons: LessonItem[]) => {
  const completed = lessons.filter((lesson) => lesson.completed).length;
  return `${completed}/${lessons.length}`;
};

const ModuleList: React.FC<Props> = ({
  modules,
  onToggleModule,
  selectedLesson,
  onSelectLesson,
  courseLockedEnabled = true,
  onBlockedLessonSelect,
  onPaymentLockedLessonSelect,
  isPreviewAccess = false,
  hasPendingPayment = false,
  fetchingModules = {},
  courseCompleted,
  courseEligible,
  onCourseCompletionClick,
  finalExamLesson,
  onSelectFinalExam,
  moduleLessonsComplete = true,
  finalExamPaymentLocked = false,
}) => {
  const reduceMotion = useReducedMotion();
  return (
    <div className="min-h-full bg-white pb-8 dark:bg-gray-900">
      {modules.map((module) => {
        const isExpanded = module.expanded;
        const isLocked = !!module.locked;

        return (
          <div
            key={module.id}
            className="overflow-hidden border-b border-slate-200 dark:border-gray-700"
          >
            {/* Module Header */}
            <button
              type="button"
              onClick={() => onToggleModule(module.id)}
              aria-expanded={isExpanded && !isLocked}
              aria-controls={`module-lessons-${module.id}`}
              className={`flex w-full items-center justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                isLocked
                  ? 'bg-gray-500 text-white opacity-80 dark:bg-gray-600'
                  : 'bg-gray-600 text-white hover:bg-gray-700 dark:bg-gray-700 dark:hover:bg-gray-600'
              }`}
            >
              <div className="flex items-center gap-2 sm:gap-3 flex-1 px-4 py-2 sm:py-3">
                <div className="text-left min-w-0">
                  <div className="break-words text-sm font-semibold leading-snug">
                    {module.title}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 px-4">
                {!isLocked && (
                  <span className="text-xs font-medium text-white">
                    {getProgress(module.lessons ?? [])}
                  </span>
                )}
                <div className="w-6 h-6 sm:w-8 sm:h-8 flex items-center justify-center">
                  {isLocked ? (
                    <Lock size={16} />
                  ) : (
                    <ChevronUp
                      size={16}
                      className={`text-white transition-transform motion-reduce:transition-none ${isExpanded ? 'rotate-0' : 'rotate-180'}`}
                    />
                  )}
                </div>
              </div>
            </button>

            {/* Lessons */}
            <AnimatePresence initial={false}>
            {isExpanded && !isLocked && (
              <motion.div id={`module-lessons-${module.id}`} initial={reduceMotion ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduceMotion ? undefined : { height: 0, opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.2 }} className="overflow-hidden bg-white dark:bg-gray-900">
                {fetchingModules[module.id] ? (
                  <CurriculumSkeleton />
                ) : (
                  (module.lessons ?? []).map((lesson, lessonIndex) => {
                    const active = selectedLesson?.id === lesson.id;
                    const isPaymentLocked = Boolean(lesson.isPaymentLocked);

                    const isLessonBlocked =
                      !isPaymentLocked &&
                      courseLockedEnabled &&
                      (module.lessons || []).slice(0, lessonIndex).some((l) => !l.completed);

                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        aria-current={active ? 'step' : undefined}
                        onClick={() => {
                          if (isPaymentLocked) {
                            onPaymentLockedLessonSelect?.();
                            return;
                          }
                          if (isLessonBlocked) {
                            if (onBlockedLessonSelect) onBlockedLessonSelect();
                            return;
                          }
                          onSelectLesson(lesson);
                        }}
                        className={`flex w-full items-center gap-3 border-l-[3px] py-3 pl-3 pr-4 text-left transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                          isPaymentLocked || isLessonBlocked
                            ? 'border-transparent bg-white opacity-60 dark:bg-gray-900'
                            : active
                              ? 'border-primary bg-blue-50/80 dark:bg-blue-950/40'
                              : 'border-transparent bg-white hover:bg-slate-50 dark:bg-gray-900 dark:hover:bg-gray-800'
                        }`}
                      >
                        {/* Icon */}
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 dark:bg-gray-800">
                          {getContentIcon(lesson.type ?? '')}
                        </div>

                        {/* Lesson Info */}
                        <div className="flex-1 min-w-0">
                          <div
                            className={`break-words text-sm font-medium leading-snug ${
                              isPaymentLocked || isLessonBlocked
                                ? 'text-gray-400 dark:text-gray-500'
                                : active
                                  ? 'dark:text-blue-300'
                                  : 'text-gray-900 dark:text-gray-100'
                            }`}
                          >
                            {lesson.title}
                          </div>
                          <div className="mt-1 text-xs leading-snug text-gray-500 dark:text-gray-400">
                            {isPaymentLocked
                              ? hasPendingPayment
                                ? 'Awaiting payment confirmation'
                                : isPreviewAccess
                                  ? 'Available after payment approval'
                                  : 'Locked'
                              : isLessonBlocked
                                ? 'Complete previous lesson first'
                                : getContentTypeLabel(lesson.type ?? '')}
                          </div>
                        </div>

                        {/* Completion indicator */}
                        <div className="shrink-0 self-center flex items-center justify-center">
                          {isPaymentLocked || isLessonBlocked ? (
                            <Lock className="w-4 h-4 text-gray-300 dark:text-gray-600" />
                          ) : lesson.completed ? (
                            <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 text-green-500 dark:text-green-400" />
                          ) : (
                            <Circle className="w-5 h-5 sm:w-6 sm:h-6 text-gray-300 dark:text-gray-600" />
                          )}
                        </div>
                      </button>
                    );
                  })
                )}

                {modules[modules?.length - 1]?.id === module.id && finalExamLesson ? (
                  <div className="border-t border-slate-100 pt-3 dark:border-gray-800">
                    <p className="mb-1 px-4 text-[10px] font-semibold uppercase text-slate-500 dark:text-gray-400">
                      Course Final Exam
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectFinalExam?.()}
                      aria-current={selectedLesson?.id === finalExamLesson.id ? 'step' : undefined}
                      className={`flex w-full items-center gap-3 border-l-[3px] py-3 pl-3 pr-4 text-left transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                        selectedLesson?.id === finalExamLesson.id
                          ? 'border-primary bg-blue-50/80 dark:bg-blue-950/40'
                          : finalExamPaymentLocked || !moduleLessonsComplete
                            ? 'border-transparent bg-white opacity-60 dark:bg-gray-900'
                            : 'border-transparent bg-white hover:bg-slate-50 dark:bg-gray-900 dark:hover:bg-gray-800'
                      }`}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 dark:bg-gray-800">
                        {getContentIcon(ContentType.EXAM)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div
                          className="break-words text-sm font-medium leading-snug text-slate-900 dark:text-gray-100"
                        >
                          {finalExamLesson.title}
                        </div>
                        <div className="mt-1 text-xs leading-snug text-slate-500 dark:text-gray-400">
                          {finalExamPaymentLocked
                            ? hasPendingPayment
                              ? 'Locked — awaiting payment confirmation'
                              : 'Locked — available after payment approval'
                            : !moduleLessonsComplete
                              ? 'Locked — complete all lessons first'
                              : finalExamLesson.completed
                                ? 'Final exam · Passed'
                                : 'Final exam · Ready to attempt'}
                        </div>
                      </div>
                      <div className="shrink-0 self-center flex items-center justify-center">
                        {finalExamPaymentLocked || !moduleLessonsComplete ? (
                          <Lock className="h-4 w-4 text-slate-400" />
                        ) : finalExamLesson.completed ? (
                          <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 text-green-500 dark:text-green-400" />
                        ) : (
                          <Circle className="h-5 w-5 text-slate-300 dark:text-gray-600" />
                        )}
                      </div>
                    </button>
                  </div>
                ) : null}

                {/* Course Completion Button — only show on last module */}
                {modules[modules?.length - 1]?.id === module.id && (
                  <button
                    type="button"
                    aria-current={selectedLesson?.id === 'course-completion' || selectedLesson?.type === 'COURSE_COMPLETION' ? 'step' : undefined}
                    onClick={() => {
                      const canComplete =
                        courseEligible &&
                        (!finalExamLesson || finalExamLesson.completed);
                      if (canComplete) {
                        onCourseCompletionClick();
                      } else {
                        onSelectLesson({
                          id: 'course-completion',
                          type: 'COURSE_COMPLETION',
                        } as LessonItem);
                      }
                    }}
                    className={`flex w-full items-center gap-3 border-l-[3px] py-3 pl-3 pr-4 text-left transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                      selectedLesson?.id === 'course-completion' ||
                      selectedLesson?.type === 'COURSE_COMPLETION'
                        ? 'border-primary bg-blue-50/80 dark:bg-blue-950/40'
                        : 'border-transparent bg-white hover:bg-slate-50 dark:bg-gray-900 dark:hover:bg-gray-800'
                    }`}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 dark:bg-gray-800">
                      <Award
                        className={`w-5 h-5 ${
                          courseCompleted
                            ? 'text-green-500 dark:text-green-400'
                            : courseEligible
                              ? 'text-primary'
                              : 'text-gray-400 dark:text-gray-600'
                        }`}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-sm font-medium ${
                          courseCompleted
                            ? 'text-green-600 dark:text-green-400'
                            : courseEligible
                              ? 'text-primary dark:text-blue-400'
                              : 'text-gray-500 dark:text-gray-400'
                        }`}
                      >
                        Complete Course
                      </div>
                      <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        {!courseEligible
                          ? 'Finish all lessons first'
                          : finalExamLesson && !finalExamLesson.completed
                            ? 'Pass the final exam first'
                            : !courseCompleted
                              ? 'View certificate & finish'
                              : 'Completed'}
                      </div>
                    </div>

                    <div className="shrink-0 self-center flex items-center justify-center">
                      {courseCompleted && (
                        <div
                          className={`w-5 h-5 sm:w-6 sm:h-6 ${
                            courseEligible
                              ? 'text-primary dark:text-blue-400'
                              : 'text-gray-300 dark:text-gray-600'
                          }`}
                        />
                      )}
                    </div>
                  </button>
                )}
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
};

export default ModuleList;
