'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Loader2, Video } from 'lucide-react';
import { DeleteDialog } from '@/components/dialog/delete-dialog';
import { BuilderLessonShell } from '@/components/course-builder/builder-lesson-shell';
import {
  AllowDownloadToggle,
  ContentVisibilityToggle,
  DocumentUploadZone,
  LessonFormFooter,
  LessonSettingsGroup,
  VideoLessonFields,
  defaultUntitledTitle,
  getContentTitleError,
  minutesToSeconds,
  resolveLessonTitle,
  secondsToMinutes,
  type VideoPlatform,
} from '@/components/course-builder/lesson-form-ui';
import TiptapEditor from '@/components/editor/TiptapEditor';
import { useCourseBuilder } from '@/components/course-builder/course-builder-context';
import {
  useCreateDocumentContent,
  useCreateTextContent,
  useCreateVideoContent,
  useDetachContent,
  useModuleContents,
  useUpdateDocumentContent,
  useUpdateTextContent,
  useUpdateVideoContent,
} from '@/hooks/use-module-contents';
import { uploadFile } from '@/api/upload';
import { ContentType, type ModuleContentItem } from '@/types/content';
import { getApiErrorMessage } from '@/lib/auth';
import { toast } from '@/lib/toast';
import { useAuthReady } from '@/hooks/use-auth-ready';
import { QuizLessonEditor } from '@/components/course-builder/quiz-lesson-editor';
import { QuizCreateForm } from '@/components/course-builder/quiz-create-form';
import { AssignmentLessonEditor } from '@/components/course-builder/assignment-lesson-editor';
import { AssignmentCreateForm } from '@/components/course-builder/assignment-create-form';
import { buildExamBuilderPath } from '@/lib/course-builder-navigation';

interface ContentPanelProps {
  moduleId: string | null;
  courseSlug?: string;
  readOnly?: boolean;
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex h-full min-h-[24rem] items-center justify-center p-8">
      <div className="max-w-md rounded-lg border border-dashed border-border/80 bg-white px-8 py-10 text-center shadow-sm">
        <h3 className="text-lg font-semibold text-foreground">{title}</h3>
        <p className="mt-2 text-[13px] text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

function LessonIcon({ type }: { type: 'text' | 'video' | 'document' }) {
  if (type === 'video') {
    return <Video className="h-4.5 w-4.5 text-violet-600" strokeWidth={2} />;
  }

  return <FileText className="h-4.5 w-4.5 text-primary" strokeWidth={2} />;
}

function isValidUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

function hasLessonChanges(
  payload: Record<string, unknown>,
  current: Record<string, unknown>,
): boolean {
  return Object.entries(payload).some(([key, value]) => {
    if (value === undefined) return false;
    const previous = current[key];
    if (key === 'title' || key === 'description') {
      return String(value ?? '').trim() !== String(previous ?? '').trim();
    }
    return value !== previous;
  });
}

function LessonCreateForm({
  moduleId,
  type,
  onCreated,
  onCancel,
}: {
  moduleId: string;
  type: 'text' | 'video' | 'document';
  onCreated: (contentId: string) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [body, setBody] = useState('<p></p>');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoPlatform, setVideoPlatform] = useState<VideoPlatform>('youtube');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [allowDownload, setAllowDownload] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  const createText = useCreateTextContent(moduleId);
  const createVideo = useCreateVideoContent(moduleId);
  const createDocument = useCreateDocumentContent(moduleId);

  const isSubmitting =
    createText.isPending || createVideo.isPending || createDocument.isPending || isUploading;

  const handleDocumentUpload = async (file: File) => {
    setIsUploading(true);
    try {
      const url = await uploadFile(file);
      setFileUrl(url);
      setUploadedFileName(file.name);
      toast.success('Document uploaded successfully.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Unable to upload document.'));
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async () => {
    const resolvedTitle = resolveLessonTitle(title, type);
    const sharedPayload = {
      title: resolvedTitle,
      description: description.trim() || undefined,
      isPublished: isVisible,
    };

    if (type === 'text') {
      const plainBody = body.replace(/<[^>]+>/g, '').trim();
      if (!plainBody) {
        toast.error('Lesson body is required.');
        return;
      }
      const response = await createText.mutateAsync({
        ...sharedPayload,
        body,
      });
      onCreated(response.data.contentId);
      return;
    }

    if (type === 'video') {
      const trimmedUrl = videoUrl.trim();
      if (!trimmedUrl) {
        toast.error('Video URL is required.');
        return;
      }
      if (!isValidUrl(trimmedUrl)) {
        toast.error('Enter a valid video URL.');
        return;
      }

      const response = await createVideo.mutateAsync({
        ...sharedPayload,
        videoUrl: trimmedUrl,
        durationSeconds: minutesToSeconds(durationMinutes),
        allowDownload,
      });
      onCreated(response.data.contentId);
      return;
    }

    if (!fileUrl) {
      toast.error('Upload a document first.');
      return;
    }

    const response = await createDocument.mutateAsync({
      ...sharedPayload,
      fileUrl,
      allowDownload,
    });
    onCreated(response.data.contentId);
  };

  const settings = (
    <LessonSettingsGroup>
      <ContentVisibilityToggle visible={isVisible} onChange={setIsVisible} disabled={isSubmitting} />
      {type !== 'text' ? (
        <AllowDownloadToggle
          enabled={allowDownload}
          onChange={setAllowDownload}
          disabled={isSubmitting}
        />
      ) : null}
    </LessonSettingsGroup>
  );

  const submitLabel =
    type === 'video' ? 'Create Video' : type === 'document' ? 'Create Document' : 'Create Lesson';

  return (
    <BuilderLessonShell
      title={title}
      onTitleChange={setTitle}
      titlePlaceholder={defaultUntitledTitle(type)}
      description={description}
      onDescriptionChange={setDescription}
      onDelete={onCancel}
      icon={<LessonIcon type={type} />}
      settings={settings}
      footer={
        <LessonFormFooter
          onCancel={onCancel}
          onSubmit={() => void handleSubmit()}
          submitLabel={submitLabel}
          isSubmitting={isSubmitting}
        />
      }
    >
      {type === 'text' ? (
        <TiptapEditor
          name="lesson-body-create"
          content={body}
          onChange={setBody}
          placeholder="Write lesson content..."
          stickyToolbar={false}
        />
      ) : null}

      {type === 'video' ? (
        <VideoLessonFields
          platform={videoPlatform}
          onPlatformChange={setVideoPlatform}
          videoUrl={videoUrl}
          onVideoUrlChange={setVideoUrl}
          durationMinutes={durationMinutes}
          onDurationMinutesChange={setDurationMinutes}
          disabled={isSubmitting}
        />
      ) : null}

      {type === 'document' ? (
        <DocumentUploadZone
          onFileSelect={(file) => void handleDocumentUpload(file)}
          isUploading={isUploading}
          fileName={uploadedFileName}
          disabled={isSubmitting}
        />
      ) : null}
    </BuilderLessonShell>
  );
}

function TextLessonEditor({
  item,
  moduleId,
  onDelete,
  readOnly = false,
}: {
  item: ModuleContentItem;
  moduleId: string;
  onDelete: () => void;
  readOnly?: boolean;
}) {
  const [title, setTitle] = useState(item.content.title);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [description, setDescription] = useState(item.content.description ?? '');
  const [body, setBody] = useState(item.content.textContent?.body ?? '<p></p>');
  const [isVisible, setIsVisible] = useState(item.content.isPublished);
  const updateMutation = useUpdateTextContent(moduleId);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setTitle(item.content.title);
    setTitleError(null);
    setDescription(item.content.description ?? '');
    setBody(item.content.textContent?.body ?? '<p></p>');
    setIsVisible(item.content.isPublished);
  }, [item]);

  const scheduleSave = (payload: {
    title?: string;
    description?: string;
    body?: string;
    isPublished?: boolean;
  }) => {
    if (readOnly) return;
    if (!hasLessonChanges(payload, {
      title: item.content.title,
      description: item.content.description,
      body: item.content.textContent?.body ?? '<p></p>',
      isPublished: item.content.isPublished,
    })) {
      return;
    }
    const nextTitle = payload.title ?? title;
    const error = getContentTitleError(nextTitle);
    setTitleError(error);
    if (error) {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      return;
    }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      updateMutation.mutate({
        contentId: item.contentId,
        payload: {
          ...payload,
          title: nextTitle.trim(),
        },
      });
    }, 600);
  };

  return (
    <BuilderLessonShell
      readOnly={readOnly}
      title={title}
      titleError={titleError}
      onTitleChange={(value) => {
        if (readOnly) return;
        setTitle(value);
        const error = getContentTitleError(value);
        setTitleError(error);
        if (error) {
          if (saveTimer.current) clearTimeout(saveTimer.current);
          return;
        }
        scheduleSave({ title: value, description, body, isPublished: isVisible });
      }}
      onTitleBlur={
        readOnly
          ? undefined
          : () => {
              const error = getContentTitleError(title);
              setTitleError(error);
              if (error) return;
              scheduleSave({ title, description, body, isPublished: isVisible });
            }
      }
      description={description}
      onDescriptionChange={(value) => {
        if (readOnly) return;
        setDescription(value);
        scheduleSave({
          title,
          description: value.trim() || undefined,
          body,
          isPublished: isVisible,
        });
      }}
      onDelete={readOnly ? undefined : onDelete}
      icon={<LessonIcon type="text" />}
      settings={
        <LessonSettingsGroup>
          <ContentVisibilityToggle
            visible={isVisible}
            disabled={readOnly}
            onChange={(value) => {
              if (readOnly) return;
              setIsVisible(value);
              scheduleSave({
                title,
                description: description || undefined,
                body,
                isPublished: value,
              });
            }}
          />
        </LessonSettingsGroup>
      }
    >
      <TiptapEditor
        name={`lesson-body-${item.contentId}`}
        content={body}
        isPreview={readOnly}
        onChange={(value) => {
          if (readOnly) return;
          setBody(value);
          scheduleSave({
            title,
            description: description || undefined,
            body: value,
            isPublished: isVisible,
          });
        }}
        stickyToolbar={false}
      />
    </BuilderLessonShell>
  );
}

function VideoLessonEditor({
  item,
  moduleId,
  onDelete,
  readOnly = false,
}: {
  item: ModuleContentItem;
  moduleId: string;
  onDelete: () => void;
  readOnly?: boolean;
}) {
  const [title, setTitle] = useState(item.content.title);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [description, setDescription] = useState(item.content.description ?? '');
  const [videoUrl, setVideoUrl] = useState(item.content.videoContent?.videoUrl ?? '');
  const [videoPlatform, setVideoPlatform] = useState<VideoPlatform>('youtube');
  const [durationMinutes, setDurationMinutes] = useState(
    secondsToMinutes(item.content.videoContent?.durationSeconds),
  );
  const [isVisible, setIsVisible] = useState(item.content.isPublished);
  const [allowDownload, setAllowDownload] = useState(
    item.content.videoContent?.allowDownload ?? true,
  );
  const updateMutation = useUpdateVideoContent(moduleId);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setTitle(item.content.title);
    setTitleError(null);
    setDescription(item.content.description ?? '');
    setVideoUrl(item.content.videoContent?.videoUrl ?? '');
    setDurationMinutes(secondsToMinutes(item.content.videoContent?.durationSeconds));
    setIsVisible(item.content.isPublished);
    setAllowDownload(item.content.videoContent?.allowDownload ?? true);
  }, [item]);

  const buildPayload = (overrides?: {
    title?: string;
    description?: string;
    videoUrl?: string;
    durationMinutes?: string;
    isPublished?: boolean;
    allowDownload?: boolean;
  }) => ({
    title: (overrides?.title ?? title).trim(),
    description: (overrides?.description ?? description).trim() || undefined,
    videoUrl: overrides?.videoUrl ?? videoUrl,
    durationSeconds: minutesToSeconds(overrides?.durationMinutes ?? durationMinutes),
    isPublished: overrides?.isPublished ?? isVisible,
    allowDownload: overrides?.allowDownload ?? allowDownload,
  });

  const save = (payload: ReturnType<typeof buildPayload>) => {
    if (readOnly) return;
    if (!hasLessonChanges(payload, {
      title: item.content.title,
      description: item.content.description,
      videoUrl: item.content.videoContent?.videoUrl ?? '',
      durationSeconds: item.content.videoContent?.durationSeconds,
      isPublished: item.content.isPublished,
      allowDownload: item.content.videoContent?.allowDownload ?? true,
    })) {
      return;
    }
    const error = getContentTitleError(payload.title);
    setTitleError(error);
    if (error) {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      return;
    }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      updateMutation.mutate({ contentId: item.contentId, payload });
    }, 600);
  };

  return (
    <BuilderLessonShell
      readOnly={readOnly}
      title={title}
      titleError={titleError}
      onTitleChange={(value) => {
        if (readOnly) return;
        setTitle(value);
        const error = getContentTitleError(value);
        setTitleError(error);
        if (error) {
          if (saveTimer.current) clearTimeout(saveTimer.current);
          return;
        }
        save(buildPayload({ title: value }));
      }}
      onTitleBlur={
        readOnly
          ? undefined
          : () => {
              const error = getContentTitleError(title);
              setTitleError(error);
              if (error) return;
              save(buildPayload());
            }
      }
      description={description}
      onDescriptionChange={(value) => {
        if (readOnly) return;
        setDescription(value);
        save(buildPayload({ description: value }));
      }}
      onDescriptionBlur={readOnly ? undefined : () => save(buildPayload())}
      onDelete={readOnly ? undefined : onDelete}
      icon={<LessonIcon type="video" />}
      settings={
        <LessonSettingsGroup>
          <ContentVisibilityToggle
            visible={isVisible}
            disabled={readOnly}
            onChange={(value) => {
              if (readOnly) return;
              setIsVisible(value);
              save(buildPayload({ isPublished: value }));
            }}
          />
          <AllowDownloadToggle
            enabled={allowDownload}
            disabled={readOnly}
            onChange={(value) => {
              if (readOnly) return;
              setAllowDownload(value);
              save(buildPayload({ allowDownload: value }));
            }}
          />
        </LessonSettingsGroup>
      }
    >
      <VideoLessonFields
        platform={videoPlatform}
        onPlatformChange={setVideoPlatform}
        videoUrl={videoUrl}
        onVideoUrlChange={setVideoUrl}
        onVideoUrlBlur={readOnly ? undefined : () => save(buildPayload())}
        durationMinutes={durationMinutes}
        onDurationMinutesChange={setDurationMinutes}
        onDurationMinutesBlur={readOnly ? undefined : () => save(buildPayload())}
        disabled={readOnly}
      />
    </BuilderLessonShell>
  );
}

function DocumentLessonEditor({
  item,
  moduleId,
  onDelete,
  readOnly = false,
}: {
  item: ModuleContentItem;
  moduleId: string;
  onDelete: () => void;
  readOnly?: boolean;
}) {
  const [title, setTitle] = useState(item.content.title);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [description, setDescription] = useState(item.content.description ?? '');
  const [fileUrl, setFileUrl] = useState(item.content.documentContent?.fileUrl ?? '');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(item.content.isPublished);
  const [allowDownload, setAllowDownload] = useState(
    item.content.documentContent?.allowDownload ?? true,
  );
  const [isUploading, setIsUploading] = useState(false);
  const updateMutation = useUpdateDocumentContent(moduleId);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setTitle(item.content.title);
    setTitleError(null);
    setDescription(item.content.description ?? '');
    setFileUrl(item.content.documentContent?.fileUrl ?? '');
    setUploadedFileName(null);
    setIsVisible(item.content.isPublished);
    setAllowDownload(item.content.documentContent?.allowDownload ?? true);
  }, [item]);

  const save = (payload: {
    title?: string;
    description?: string;
    fileUrl?: string;
    isPublished?: boolean;
    allowDownload?: boolean;
  }) => {
    if (readOnly) return;
    if (!hasLessonChanges(payload, {
      title: item.content.title,
      description: item.content.description,
      fileUrl: item.content.documentContent?.fileUrl ?? '',
      isPublished: item.content.isPublished,
      allowDownload: item.content.documentContent?.allowDownload ?? true,
    })) {
      return;
    }
    const nextTitle = payload.title ?? title;
    const error = getContentTitleError(nextTitle);
    setTitleError(error);
    if (error) {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      return;
    }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      updateMutation.mutate({
        contentId: item.contentId,
        payload: {
          ...payload,
          title: nextTitle.trim(),
        },
      });
    }, 600);
  };

  const handleDocumentUpload = async (file: File) => {
    if (readOnly) return;
    const error = getContentTitleError(title);
    setTitleError(error);
    if (error) return;

    setIsUploading(true);
    try {
      const url = await uploadFile(file);
      setFileUrl(url);
      setUploadedFileName(file.name);
      save({ title, description: description || undefined, fileUrl: url });
      toast.success('Document uploaded successfully.');
    } catch (uploadError) {
      toast.error(getApiErrorMessage(uploadError, 'Unable to upload document.'));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <BuilderLessonShell
      readOnly={readOnly}
      title={title}
      titleError={titleError}
      onTitleChange={(value) => {
        if (readOnly) return;
        setTitle(value);
        const error = getContentTitleError(value);
        setTitleError(error);
        if (error) {
          if (saveTimer.current) clearTimeout(saveTimer.current);
          return;
        }
        save({ title: value.trim(), description: description || undefined, fileUrl });
      }}
      onTitleBlur={
        readOnly
          ? undefined
          : () => {
              const error = getContentTitleError(title);
              setTitleError(error);
              if (error) return;
              save({ title: title.trim(), description: description || undefined, fileUrl });
            }
      }
      description={description}
      onDescriptionChange={(value) => {
        if (readOnly) return;
        setDescription(value);
        save({ title, description: value.trim() || undefined, fileUrl });
      }}
      onDescriptionBlur={
        readOnly
          ? undefined
          : () =>
              save({
                title: title.trim(),
                description: description.trim() || undefined,
                fileUrl,
              })
      }
      onDelete={readOnly ? undefined : onDelete}
      icon={<LessonIcon type="document" />}
      settings={
        <LessonSettingsGroup>
          <ContentVisibilityToggle
            visible={isVisible}
            disabled={readOnly}
            onChange={(value) => {
              if (readOnly) return;
              setIsVisible(value);
              save({
                title,
                description: description || undefined,
                fileUrl,
                isPublished: value,
              });
            }}
          />
          <AllowDownloadToggle
            enabled={allowDownload}
            disabled={readOnly}
            onChange={(value) => {
              if (readOnly) return;
              setAllowDownload(value);
              save({
                title,
                description: description || undefined,
                fileUrl,
                allowDownload: value,
              });
            }}
          />
        </LessonSettingsGroup>
      }
    >
      <DocumentUploadZone
        onFileSelect={(file) => void handleDocumentUpload(file)}
        isUploading={isUploading}
        fileName={uploadedFileName ?? (fileUrl ? fileUrl.split('/').pop() : null)}
        disabled={readOnly}
      />
    </BuilderLessonShell>
  );
}

const EMPTY_MODULE_CONTENTS: ModuleContentItem[] = [];

function ExamContentRedirect({
  item,
  courseSlug,
}: {
  item: ModuleContentItem;
  courseSlug: string;
}) {
  const router = useRouter();
  const examId = item.content.assessment?.exam?.id;

  useEffect(() => {
    if (!examId) return;
    router.push(
      buildExamBuilderPath({
        examId,
        courseSlug,
        contentId: item.contentId,
        returnTo: 'builder',
      }),
    );
  }, [examId, courseSlug, item.contentId, router]);

  return (
    <div className="flex h-full min-h-[24rem] flex-col items-center justify-center gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">Opening exam builder...</p>
    </div>
  );
}

export function ContentPanel({
  moduleId,
  courseSlug,
  readOnly = false,
}: ContentPanelProps) {
  const router = useRouter();
  const {
    selectedContentId,
    setSelectedContentId,
    creatingLessonType,
    cancelCreatingLesson,
  } = useCourseBuilder();

  const contentsDataRef = useRef<ModuleContentItem[] | undefined>(undefined);
  const authReady = useAuthReady();
  const { data: contentsData, isPending } = useModuleContents(
    moduleId ?? '',
    authReady && Boolean(moduleId),
  );
  const contents: ModuleContentItem[] =
    contentsData ?? contentsDataRef.current ?? EMPTY_MODULE_CONTENTS;
  if (contentsData) {
    contentsDataRef.current = contentsData;
  }
  const detachMutation = useDetachContent(moduleId ?? '');
  const [contentToDetach, setContentToDetach] = useState<ModuleContentItem | null>(null);

  const selectedItem = contents.find((item) => item.contentId === selectedContentId) ?? null;

  useEffect(() => {
    if (!selectedContentId || selectedItem) return;
    const remapped = contents.find(
      (item) => item.content.clonedFromContentId === selectedContentId,
    );
    if (remapped) {
      setSelectedContentId(remapped.contentId);
    }
  }, [contents, selectedContentId, selectedItem, setSelectedContentId]);

  useEffect(() => {
    if (readOnly || creatingLessonType !== 'exam' || !courseSlug) return;
    router.push(
      buildExamBuilderPath({
        courseSlug,
        returnTo: 'builder',
      }),
    );
    cancelCreatingLesson();
  }, [creatingLessonType, courseSlug, readOnly, router, cancelCreatingLesson]);

  useEffect(() => {
    if (!moduleId || creatingLessonType || selectedContentId || contents.length === 0) return;
    setSelectedContentId(contents[0].contentId);
  }, [moduleId, creatingLessonType, selectedContentId, contents, setSelectedContentId]);

  if (!moduleId) {
    return (
      <EmptyState
        title="Select a module"
        description="Choose a module from the sidebar to view or create lessons."
      />
    );
  }

  if (creatingLessonType) {
    if (creatingLessonType === 'quiz') {
      return (
        <QuizCreateForm
          moduleId={moduleId}
          onCreated={(contentId) => {
            cancelCreatingLesson();
            setSelectedContentId(contentId);
          }}
          onCancel={cancelCreatingLesson}
        />
      );
    }

    if (creatingLessonType === 'assignment') {
      return (
        <AssignmentCreateForm
          moduleId={moduleId}
          onCreated={(contentId) => {
            cancelCreatingLesson();
            setSelectedContentId(contentId);
          }}
          onCancel={cancelCreatingLesson}
        />
      );
    }

    if (creatingLessonType === 'exam') {
      return (
        <div className="flex h-full min-h-[24rem] flex-col items-center justify-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Opening exam builder...</p>
        </div>
      );
    }

    return (
      <LessonCreateForm
        moduleId={moduleId}
        type={creatingLessonType}
        onCreated={(contentId) => {
          cancelCreatingLesson();
          setSelectedContentId(contentId);
        }}
        onCancel={cancelCreatingLesson}
      />
    );
  }

  if (isPending && !selectedItem) {
    return (
      <div className="flex h-full min-h-[24rem] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!selectedItem) {
    return (
      <EmptyState
        title="Select a lesson"
        description="Pick a lesson from the module sidebar or add a new lesson using + Lesson."
      />
    );
  }

  const handleDetach = () => setContentToDetach(selectedItem);

  return (
    <>
      {selectedItem.content.type === ContentType.TEXT ? (
        <TextLessonEditor
          key={selectedItem.contentId}
          item={selectedItem}
          moduleId={moduleId}
          onDelete={handleDetach}
          readOnly={readOnly}
        />
      ) : null}
      {selectedItem.content.type === ContentType.VIDEO ? (
        <VideoLessonEditor
          key={selectedItem.contentId}
          item={selectedItem}
          moduleId={moduleId}
          onDelete={handleDetach}
          readOnly={readOnly}
        />
      ) : null}
      {selectedItem.content.type === ContentType.DOCUMENT ? (
        <DocumentLessonEditor
          key={selectedItem.contentId}
          item={selectedItem}
          moduleId={moduleId}
          onDelete={handleDetach}
          readOnly={readOnly}
        />
      ) : null}
      {selectedItem.content.type === ContentType.QUIZ ? (
        <QuizLessonEditor
          key={selectedItem.contentId}
          item={selectedItem}
          moduleId={moduleId}
          onDelete={handleDetach}
          readOnly={readOnly}
        />
      ) : null}
      {selectedItem.content.type === ContentType.ASSIGNMENT ? (
        <AssignmentLessonEditor
          key={selectedItem.contentId}
          item={selectedItem}
          moduleId={moduleId}
          onDelete={handleDetach}
          readOnly={readOnly}
        />
      ) : null}
      {selectedItem.content.type === ContentType.EXAM && courseSlug && moduleId ? (
        <ExamContentRedirect item={selectedItem} courseSlug={courseSlug} />
      ) : null}

      {!readOnly ? (
      <DeleteDialog
        isOpen={Boolean(contentToDetach)}
        onOpenChange={(open) => {
          if (!open) setContentToDetach(null);
        }}
        title="Remove lesson"
        description={
          contentToDetach
            ? `Remove "${contentToDetach.content.title}" from this module? The content will remain in the library.`
            : undefined
        }
        confirmText="Remove lesson"
        onConfirm={async () => {
          if (!contentToDetach || !moduleId) return;
          await detachMutation.mutateAsync(contentToDetach.contentId);
          if (selectedContentId === contentToDetach.contentId) {
            setSelectedContentId(null);
          }
          setContentToDetach(null);
        }}
      />
      ) : null}
    </>
  );
}
