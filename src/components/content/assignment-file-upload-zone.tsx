'use client';

import { useRef, useState } from 'react';
import { ArrowUp, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DocumentFileIcon } from '@/components/shared/document-file-icon';
import { fileNameFromUrl } from '@/lib/assignment-submission-files';
import { cn } from '@/lib/utils';
import { toast } from '@/lib/toast';

export const ASSIGNMENT_UPLOAD_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const ASSIGNMENT_UPLOAD_MAX_FILES = 20;

const SUPPORTED_LABEL = 'PDF, Word, Excel, PowerPoint, images, ZIP, TXT';
const ACCEPT =
  'image/*,.pdf,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,application/zip,.txt,text/plain';

function filterValidFiles(files: File[], currentCount: number): File[] {
  const remaining = ASSIGNMENT_UPLOAD_MAX_FILES - currentCount;
  if (remaining <= 0) {
    toast.error(`You can attach up to ${ASSIGNMENT_UPLOAD_MAX_FILES} files per submission.`);
    return [];
  }

  const accepted: File[] = [];
  for (const file of files) {
    if (accepted.length >= remaining) {
      toast.error(`Only ${remaining} more file(s) can be added.`);
      break;
    }
    if (file.size > ASSIGNMENT_UPLOAD_MAX_FILE_SIZE_BYTES) {
      toast.error(`${file.name} exceeds the 10 MB limit.`);
      continue;
    }
    accepted.push(file);
  }

  return accepted;
}

interface AssignmentFileUploadZoneProps {
  fileUrls: string[];
  uploading: boolean;
  disabled?: boolean;
  onFilesSelected: (files: File[]) => void | Promise<void>;
  onRemove: (index: number) => void;
}

export function AssignmentFileUploadZone({
  fileUrls,
  uploading,
  disabled = false,
  onFilesSelected,
  onRemove,
}: AssignmentFileUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const isBusy = disabled || uploading;

  const openPicker = () => {
    if (!isBusy) {
      inputRef.current?.click();
    }
  };

  const processSelection = (list: FileList | null) => {
    if (!list?.length) return;
    const valid = filterValidFiles(Array.from(list), fileUrls.length);
    if (valid.length > 0) {
      void onFilesSelected(valid);
    }
  };

  return (
    <div className="space-y-3">
      <h4 className="text-base font-semibold text-foreground">Upload Files</h4>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        className="sr-only"
        disabled={isBusy}
        onChange={(event) => {
          processSelection(event.target.files);
          event.target.value = '';
        }}
      />

      <div
        role="button"
        tabIndex={isBusy ? -1 : 0}
        aria-disabled={isBusy}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openPicker();
          }
        }}
        onClick={openPicker}
        onDragEnter={(event) => {
          event.preventDefault();
          if (!isBusy) setIsDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!isBusy) setIsDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          if (event.currentTarget.contains(event.relatedTarget as Node)) return;
          setIsDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          if (isBusy) return;
          processSelection(event.dataTransfer.files);
        }}
        className={cn(
          'rounded-xl border border-dashed px-6 py-10 text-center transition-colors',
          isBusy ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
          isDragging
            ? 'border-primary bg-primary/5'
            : 'border-border/80 bg-muted/10 hover:border-primary/35 hover:bg-muted/20',
        )}
      >
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground shadow-sm">
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          ) : (
            <ArrowUp className="h-5 w-5" />
          )}
        </span>

        <p className="text-sm text-muted-foreground">
          Drag and Drop files here or{' '}
          <button
            type="button"
            className="font-medium text-primary underline-offset-2 hover:underline"
            disabled={isBusy}
            onClick={(event) => {
              event.stopPropagation();
              openPicker();
            }}
          >
            choose file
          </button>
        </p>

        {uploading ? (
          <p className="mt-2 text-xs text-muted-foreground">Uploading...</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>Files supported: {SUPPORTED_LABEL}</span>
        <span>Maximum size: 10 MB per file · up to {ASSIGNMENT_UPLOAD_MAX_FILES} files</span>
      </div>

      {fileUrls.length > 0 ? (
        <ul className="space-y-2 rounded-xl border border-border/60 bg-muted/15 p-2">
          {fileUrls.map((url, index) => (
            <li
              key={`${url}-${index}`}
              className="flex items-center gap-3 rounded-lg border border-border/50 bg-background px-3 py-2.5"
            >
              <DocumentFileIcon fileNameOrUrl={url} size={28} />
              <div className="min-w-0 flex-1">
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate text-sm font-medium text-primary hover:underline"
                  onClick={(event) => event.stopPropagation()}
                >
                  {fileNameFromUrl(url)}
                </a>
                <p className="text-[11px] text-muted-foreground">Ready to submit</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => onRemove(index)}
                disabled={isBusy}
                aria-label="Remove file"
              >
                <X className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}