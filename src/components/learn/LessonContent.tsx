'use client';

import React, { useEffect, useRef, useState } from 'react';
import { TiptapContent } from '@/components/editor/TiptapContent';
import {
  FileText,
  ChevronLeft,
  ChevronRight,
  File as FileIcon,
  X,
  Maximize2,
  Download,
  ZoomIn,
  ZoomOut,
  Lock,
  Clock,
  Upload,
  Mail,
  Phone,
} from 'lucide-react';
import { ContentType } from '@/types/content';
import type { LearningLessonRaw, LearningRenderableContent } from '@/types/learning';
import { DocumentViewer, useDocumentViewer } from '@/components/content/DocumentViewer';
import { DocumentFileIcon } from '@/components/shared/document-file-icon';
import { ResponsiveVideoPlayer } from '@/components/shared/responsive-video-player';
import { QuizPlayer } from '@/components/content/QuizPlayer';
import { ExamPlayer } from '@/components/content/ExamPlayer';
import { AssignmentPlayer } from '@/components/content/AssignmentPlayer';
import { CourseCompletionPage } from './Coursecompletionpage';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

const formatDate = (d?: string | Date | null) => {
  if (!d) return '-';
  try {
    return (d instanceof Date ? d : new Date(d)).toLocaleString();
  } catch {
    return String(d);
  }
};

const EmptyState = () => (
  <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500">
    <div className="text-center">
      <FileText size={48} className="mx-auto mb-4 opacity-50" />
      <p>Select a lesson to view content</p>
    </div>
  </div>
);

const LessonHeader = ({ content }: { content: LearningRenderableContent }) => (
  <>
    <h1 className="mb-2 break-words text-2xl font-semibold leading-tight text-foreground sm:text-3xl">
      {content.title}
    </h1>
    {content.description ? (
      <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 mb-6">
        {content.description}
      </p>
    ) : null}
    <div className="flex flex-wrap gap-4 text-xs sm:text-sm text-gray-500 dark:text-gray-400 mb-6">
      <div>Date: {formatDate(content.createdAt)}</div>
    </div>
  </>
);

const TextLesson = ({ content }: { content: LearningRenderableContent }) => (
  <div className="max-w-full">
    {content.textContent?.bodyHtml ? (
      <TiptapContent
        html={content.textContent.bodyHtml}
        className="text-foreground course-content-font"
      />
    ) : (
      <div className="text-gray-600 dark:text-gray-400">No text content available.</div>
    )}
  </div>
);

const VideoLesson = ({
  content,
  onAutoComplete,
  isCompleted,
}: {
  content: LearningRenderableContent;
  onAutoComplete?: () => void;
  isCompleted?: boolean;
}) => {
  const externalUrl = content.videoContent?.externalUrl;
  const directUrl = content.videoContent?.media?.url;
  const videoUrl = externalUrl ?? directUrl ?? '';
  const hasAutoCompletedRef = useRef(false);

  useEffect(() => {
    hasAutoCompletedRef.current = false;
  }, [content.id]);

  const handleTimeUpdate = (event: React.SyntheticEvent<HTMLVideoElement>) => {
    if (isCompleted || hasAutoCompletedRef.current) return;
    const video = event.currentTarget;
    if (!video.duration || video.duration <= 0) return;
    if (video.currentTime / video.duration >= 0.9) {
      hasAutoCompletedRef.current = true;
      onAutoComplete?.();
    }
  };

  return (
    <div className="mb-3">
      {videoUrl ? (
        <div className="aspect-video w-full">
          <ResponsiveVideoPlayer
            url={videoUrl}
            title={content.title}
            className="sm:rounded-md border border-gray-200 dark:border-gray-700"
            onTimeUpdate={handleTimeUpdate}
          />
        </div>
      ) : (
        <div className="bg-gray-100 dark:bg-gray-700 p-4 text-gray-600 dark:text-gray-300">
          No video source available.
        </div>
      )}
    </div>
  );
};

const DocumentFrame = ({ documentUrl, fileName, fullScreen = false }: {
  documentUrl: string;
  fileName: string;
  fullScreen?: boolean;
}) => {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={fullScreen ? 'relative min-h-[800px]' : 'relative h-[min(72vh,720px)] min-h-[440px]'} aria-busy={!loaded}>
      {!loaded ? (
        <div role="status" aria-label="Loading document" className="pointer-events-none absolute inset-0 z-10 bg-slate-100 p-6 dark:bg-gray-800 sm:p-10">
          <div className="mx-auto max-w-2xl space-y-4 bg-white p-6 dark:bg-gray-900 sm:p-10">
            <Skeleton className="h-6 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
            <div className="space-y-3 pt-6"><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-11/12" /><Skeleton className="h-3 w-4/5" /><Skeleton className="h-3 w-full" /></div>
          </div>
          <span className="sr-only">Loading document</span>
        </div>
      ) : null}
      <iframe
        src={`https://docs.google.com/viewer?url=${encodeURIComponent(documentUrl)}&embedded=true`}
        className="h-full w-full border-0"
        style={fullScreen ? { height: 'calc(100vh - 100px)', minHeight: '800px' } : undefined}
        title={fileName}
        onLoad={() => setLoaded(true)}
      />
    </div>
  );
};

const FullScreenDocumentViewer = ({
  documentUrl,
  fileName,
  onClose,
  allowDownload = false,
}: {
  documentUrl: string;
  fileName: string;
  onClose: () => void;
  allowDownload?: boolean;
}) => {
  const [zoom, setZoom] = useState(100);
  const viewerRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab' || !viewerRef.current) return;
      const controls = Array.from(viewerRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], iframe')).filter((element) => element.getClientRects().length > 0);
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => { window.removeEventListener('keydown', onKeyDown); previousFocus?.focus(); };
  }, [onClose]);

  return (
    <div ref={viewerRef} role="dialog" aria-modal="true" aria-label={`Document viewer: ${fileName}`} className="fixed inset-0 z-50 flex flex-col bg-gray-950">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-700 bg-gray-900 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <DocumentFileIcon fileNameOrUrl={fileName} size={24} bare />
          <h3 className="truncate text-sm font-semibold text-white">{fileName}</h3>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-1.5">
            <button
              type="button"
              onClick={() => setZoom((value) => Math.max(value - 10, 50))}
              aria-label="Zoom out"
              title="Zoom out"
              disabled={zoom <= 50}
              className="p-1 hover:bg-gray-700 rounded transition-colors"
            >
              <ZoomOut className="w-4 h-4 text-gray-300" />
            </button>
            <span className="text-sm text-gray-300 min-w-12 text-center">{zoom}%</span>
            <button
              type="button"
              onClick={() => setZoom((value) => Math.min(value + 10, 200))}
              aria-label="Zoom in"
              title="Zoom in"
              disabled={zoom >= 200}
              className="p-1 hover:bg-gray-700 rounded transition-colors"
            >
              <ZoomIn className="w-4 h-4 text-gray-300" />
            </button>
          </div>
          {allowDownload ? (
            <a
              href={documentUrl}
              download={fileName}
              aria-label="Download document"
              title="Download document"
              className="px-3 sm:px-4 py-2 bg-primary hover:bg-blue-700 text-white rounded-lg flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Download</span>
            </a>
          ) : null}
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close document viewer"
            title="Close document viewer"
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-300" />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto bg-gray-800 p-2 sm:p-4">
        <div
          className="mx-auto bg-white shadow-2xl rounded"
          style={{
            transform: `scale(${zoom / 100})`,
            transformOrigin: 'top center',
            minHeight: '100%',
            width: zoom > 100 ? `${100 * (100 / zoom)}%` : '100%',
          }}
        >
          <DocumentFrame documentUrl={documentUrl} fileName={fileName} fullScreen />
        </div>
      </div>
    </div>
  );
};

const DocumentLesson = ({ content }: { content: LearningRenderableContent }) => {
  const [isFullScreen, setIsFullScreen] = useState(false);
  const documentUrl = content.documentContent?.media?.url;
  const fileName = content.documentContent?.media?.fileName || 'Document';
  const allowDownload = content.documentContent?.allowDownload ?? false;

  if (!documentUrl) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 dark:text-gray-500">
        <div className="text-center">
          <FileIcon size={48} className="mx-auto mb-4 opacity-50" />
          <p>No document available</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {isFullScreen ? (
        <FullScreenDocumentViewer
          documentUrl={documentUrl}
          fileName={fileName}
          onClose={() => setIsFullScreen(false)}
          allowDownload={allowDownload}
        />
      ) : null}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-blue-50 dark:bg-blue-950/40"><DocumentFileIcon fileNameOrUrl={fileName} size={22} bare /></span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">Document</p>
              {fileName !== 'Document' && fileName.trim().toLowerCase() !== content.title?.trim().toLowerCase() ? <p className="max-w-xs truncate text-xs text-muted-foreground sm:max-w-md" title={fileName}>{fileName}</p> : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsFullScreen(true)}
              className="h-9 gap-2"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Full Screen</span>
            </Button>
            {allowDownload ? (
              <Button asChild variant="outline" size="sm" className="h-9 gap-2"><a
                href={documentUrl}
                download={fileName}
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </a></Button>
            ) : null}
          </div>
        </div>
        <div className="overflow-hidden rounded-md border border-border bg-muted/20">
          <DocumentFrame documentUrl={documentUrl} fileName={fileName} />
        </div>
      </div>
    </>
  );
};

interface Props {
  lesson?: {
    id?: string;
    type?: string;
    title?: string;
    raw?: LearningLessonRaw;
    completed?: boolean;
    isFinalExam?: boolean;
  };
  onPrev?: () => void;
  onNext?: () => void;
  onComplete?: () => void;
  onAutoComplete?: () => void;
  onQuizProgressUpdated?: (contentId: string, moduleId: string, progress: number) => void;
  sidebarOpen?: boolean;
  onCloseSidebar?: () => void;
  courseId: string;
  courseSlug?: string;
  userId: string;
  courseTitle: string;
  enrollmentId: string;
  userName: string;
  isBlocked?: boolean;
  onBlockedAttempt?: () => void;
  isPaymentLocked?: boolean;
  hasPendingPayment?: boolean;
  onUploadPaymentProof?: () => void;
  coursePrice?: number | null;
  courseCurrency?: string | null;
  showPayToContinue?: boolean;
  onPayToContinue?: () => void;
  assignmentContinueBlockMessage?: string | null;
  isFinalExam?: boolean;
  examAttemptBlockReason?: string | null;
}

const PAYMENT_SUPPORT_EMAIL = 'info@cdyagency.com';
const PAYMENT_SUPPORT_PHONE = '+250 790 147 808';

const LessonContent = ({
  lesson,
  onPrev,
  onNext,
  onComplete,
  onAutoComplete,
  onQuizProgressUpdated,
  sidebarOpen = true,
  courseId,
  courseSlug,
  userId,
  courseTitle,
  enrollmentId,
  userName,
  isBlocked,
  onBlockedAttempt,
  isPaymentLocked,
  hasPendingPayment = false,
  onUploadPaymentProof,
  coursePrice,
  courseCurrency,
  showPayToContinue = false,
  onPayToContinue,
  assignmentContinueBlockMessage,
  isFinalExam = false,
  examAttemptBlockReason = null,
}: Props) => {
  const { viewerState, openViewer, closeViewer } = useDocumentViewer();
  const [hasReachedBottom, setHasReachedBottom] = useState(false);
  const [assessmentFooterTarget, setAssessmentFooterTarget] = useState<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const raw = lesson?.raw;
  const content = raw?.content ?? ({} as LearningRenderableContent);
  const type = String(content.type ?? lesson?.type ?? '').toUpperCase();
  const isCompleted = !!lesson?.completed;
  const isQuiz = type === ContentType.QUIZ;
  const isAssignment = type === ContentType.ASSIGNMENT;
  const isExam = type === ContentType.EXAM;
  const isAssessment = isQuiz || isAssignment || isExam;
  const requiresScrollToComplete = type === ContentType.TEXT;

  useEffect(() => {
    if (!requiresScrollToComplete) {
      setHasReachedBottom(true);
      return;
    }

    const container = scrollContainerRef.current;
    if (!container || !lesson || lesson.type === 'COURSE_COMPLETION') {
      setHasReachedBottom(false);
      return;
    }

    container.scrollTop = 0;

    const updateBottomReached = () => {
      const reached = container.scrollTop + container.clientHeight >= container.scrollHeight - 10;
      const notScrollable = container.scrollHeight <= container.clientHeight + 1;
      setHasReachedBottom(reached || notScrollable);
    };

    let rafId: number | null = null;
    const scheduleUpdate = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateBottomReached);
    };

    setHasReachedBottom(false);
    scheduleUpdate();

    const timeoutIds = [80, 220].map((delay) => window.setTimeout(scheduleUpdate, delay));
    container.addEventListener('scroll', updateBottomReached);
    window.addEventListener('resize', scheduleUpdate);

    const resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(container);
    if (container.firstElementChild) {
      resizeObserver.observe(container.firstElementChild);
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      timeoutIds.forEach((id) => window.clearTimeout(id));
      resizeObserver.disconnect();
      container.removeEventListener('scroll', updateBottomReached);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [lesson?.id, lesson?.type, content.id, requiresScrollToComplete]);

  if (!lesson) return <EmptyState />;

  if (isPaymentLocked) {
    return (
      <div className="flex h-full items-center justify-center bg-white px-6 dark:bg-gray-900">
        <div className="max-w-lg text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
            {hasPendingPayment ? (
              <Clock className="h-7 w-7 text-primary" />
            ) : (
              <Lock className="h-7 w-7 text-primary" />
            )}
          </div>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
            {lesson.title}
          </h2>
          {hasPendingPayment ? (
            <>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Your payment proof has been submitted and is awaiting confirmation. You will get
                full course access once your payment is approved.
              </p>
              <p className="mt-4 text-sm text-muted-foreground">
                Need help? Contact support:
              </p>
              <div className="mt-3 flex flex-col items-center gap-2 text-sm">
                <a
                  href={`mailto:${PAYMENT_SUPPORT_EMAIL}`}
                  className="inline-flex items-center gap-2 font-medium text-primary hover:underline"
                >
                  <Mail className="h-4 w-4" />
                  {PAYMENT_SUPPORT_EMAIL}
                </a>
                <a
                  href={`tel:${PAYMENT_SUPPORT_PHONE.replace(/\s/g, '')}`}
                  className="inline-flex items-center gap-2 font-medium text-primary hover:underline"
                >
                  <Phone className="h-4 w-4" />
                  {PAYMENT_SUPPORT_PHONE}
                </a>
              </div>
            </>
          ) : (
            <>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                This lesson is available after payment has been approved.
              </p>
              {coursePrice != null && coursePrice > 0 ? (
                <p className="mt-2 text-sm font-medium text-foreground">
                  Course price: {coursePrice.toLocaleString()} {courseCurrency ?? 'RWF'}
                </p>
              ) : null}
              <Button type="button" className="mt-6" onClick={onUploadPaymentProof}>
                <Upload className="mr-2 h-4 w-4" />
                Upload Payment Proof
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (lesson.type === 'COURSE_COMPLETION') {
    return (
      <CourseCompletionPage
        courseId={courseId}
        courseSlug={courseSlug}
        userId={userId}
        courseTitle={courseTitle}
        enrollmentId={enrollmentId}
        userName={userName}
      />
    );
  }

  const nextButtonDisabled =
    isBlocked || isAssessment || (requiresScrollToComplete && !hasReachedBottom);
  const waitingForBottom =
    requiresScrollToComplete && !hasReachedBottom && !isBlocked && !isAssessment;
  const nextButtonLabel = showPayToContinue
    ? hasPendingPayment
      ? 'Payment pending'
      : 'Pay to continue'
    : isPaymentLocked
      ? 'Payment required'
      : isBlocked
        ? 'Module Locked'
        : isCompleted
          ? 'Next'
          : 'Complete & Next';

  const handleNextClick = () => {
    if (showPayToContinue) {
      onPayToContinue?.();
      return;
    }
    if (isPaymentLocked) {
      onUploadPaymentProof?.();
      return;
    }
    if (isBlocked) {
      onBlockedAttempt?.();
      return;
    }
    if (isCompleted) {
      onNext?.();
    } else {
      onComplete?.();
    }
  };

  return (
    <>
      <DocumentViewer
        {...viewerState}
        onClose={closeViewer}
        allowDownload={viewerState.allowDownload}
      />

      <div ref={scrollContainerRef} className={`h-full overflow-y-auto ${isQuiz || isAssignment ? 'pb-36' : 'pb-24'} dark:bg-gray-900`}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
          <LessonHeader content={content} />
          <div className="space-y-6">
            {type === ContentType.TEXT && <TextLesson content={content} />}
            {type === ContentType.VIDEO && (
              <VideoLesson
                content={content}
                isCompleted={isCompleted}
                onAutoComplete={onAutoComplete}
              />
            )}
            {type === ContentType.DOCUMENT && <DocumentLesson content={content} />}
            {type === ContentType.QUIZ && content.quizContent ? (
              <QuizPlayer
                quizId={content.quizContent.quizId}
                courseId={courseId}
                courseSlug={courseSlug}
                contentId={content.id}
                moduleId={lesson?.raw?.moduleId}
                quizMeta={content.quizContent}
                title={content.title}
                description={content.description}
                instructions={content.quizContent.instructions}
                isCompleted={isCompleted}
                onContinue={() => onNext?.()}
                onPrevious={onPrev}
                footerTarget={assessmentFooterTarget}
                onProgressUpdated={(progress) => {
                  const moduleId = String(lesson?.raw?.moduleId || '');
                  if (lesson?.id && moduleId) {
                    onQuizProgressUpdated?.(lesson.id, moduleId, progress);
                  }
                }}
              />
            ) : null}
            {type === ContentType.ASSIGNMENT && content.assignmentContent ? (
              <AssignmentPlayer
                assignmentId={content.assignmentContent.assignmentId}
                courseId={courseId}
                courseSlug={courseSlug}
                contentId={content.id}
                title={content.title}
                description={content.description}
                assignmentMeta={content.assignmentContent}
                isCompleted={isCompleted}
                onComplete={onComplete}
                onContinue={() => onNext?.()}
                onPrevious={onPrev}
                footerTarget={assessmentFooterTarget}
                continueBlockMessage={assignmentContinueBlockMessage}
                onProgressUpdated={(progress) => {
                  const moduleId = String(lesson?.raw?.moduleId || '');
                  if (lesson?.id && moduleId) {
                    onQuizProgressUpdated?.(lesson.id, moduleId, progress);
                  }
                }}
              />
            ) : null}
            {type === ContentType.EXAM && content.examContent ? (
              <ExamPlayer
                examId={content.examContent.examId}
                courseId={courseId}
                courseSlug={courseSlug}
                contentId={content.id}
                examMeta={content.examContent}
                title={content.title}
                description={content.description}
                instructions={content.examContent.instructions}
                isCompleted={isCompleted}
                isFinalExam={Boolean(isFinalExam || lesson?.isFinalExam)}
                externalBlockReason={examAttemptBlockReason}
                onContinue={() => onNext?.()}
              />
            ) : null}
            {!Object.values(ContentType).includes(type as ContentType) ? (
              <div className="text-gray-600 dark:text-gray-400">
                This content type is not supported yet.
              </div>
            ) : null}
          </div>
        </div>

        {isQuiz || isAssignment ? (
          <div ref={setAssessmentFooterTarget} className={`fixed bottom-0 left-0 right-0 z-20 border-t border-gray-200 bg-white/95 shadow-lg backdrop-blur-sm transition-[left] duration-300 empty:hidden dark:border-gray-700 dark:bg-gray-800/95 ${sidebarOpen ? 'md:left-96' : ''}`} />
        ) : null}

        <div
          className={`fixed bottom-0 right-0 left-0 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm border-t border-gray-200 dark:border-gray-700 shadow-lg transition-all duration-300 ${sidebarOpen ? 'md:left-96' : ''} ${isAssessment ? 'hidden' : ''}`}
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
            <div className="flex justify-between w-full sm:hidden">
              <button
                type="button"
                onClick={onPrev}
                disabled={!onPrev}
                className="flex items-center justify-center w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Previous Lesson"
              >
                <ChevronLeft size={20} className="text-gray-700 dark:text-gray-300" />
              </button>
              <Button
                type="button"
                onClick={handleNextClick}
                disabled={nextButtonDisabled}
                title={nextButtonLabel}
                className={`flex items-center justify-center w-10 h-10 rounded-full text-white transition-colors ${
                  isBlocked
                    ? 'bg-gray-400 dark:bg-gray-600 cursor-not-allowed'
                    : waitingForBottom
                      ? 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                      : 'bg-primary hover:bg-primary-dark'
                }`}
              >
                {isBlocked ? <Lock size={18} /> : <ChevronRight size={20} />}
              </Button>
            </div>

            <div className="hidden sm:flex items-center justify-between w-full gap-4">
              <button
                type="button"
                onClick={onPrev}
                disabled={!onPrev}
                className="flex items-center gap-2 px-4 py-2 text-gray-700 dark:text-gray-300 font-medium rounded hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={18} />
                <span>Previous</span>
              </button>
              <Button
                type="button"
                onClick={handleNextClick}
                disabled={nextButtonDisabled}
                className={`flex items-center gap-2 px-6 py-2 font-medium rounded shadow-sm transition-colors ${
                  isBlocked
                    ? 'bg-gray-400 dark:bg-gray-600 text-white cursor-not-allowed'
                    : waitingForBottom
                      ? 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                      : 'bg-primary hover:bg-primary-dark text-white'
                }`}
              >
                {isBlocked ? <Lock size={16} /> : null}
                <span>{nextButtonLabel}</span>
                {!isBlocked && !nextButtonDisabled ? <ChevronRight size={18} /> : null}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default LessonContent;
