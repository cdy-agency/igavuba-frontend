'use client';

import { useState } from 'react';
import { Loader2, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { uploadFileAsset } from '@/api/upload';
import type { FileUploadAnswerFile } from '@/types/question-config';
import { toast } from '@/lib/toast';

export function FileUploadQuestion({
  value,
  onChange,
  maxFiles = 1,
  maxSizeBytes = 10 * 1024 * 1024,
  acceptedExtensions = [],
  disabled,
}: {
  value: FileUploadAnswerFile[];
  onChange: (files: FileUploadAnswerFile[]) => void;
  maxFiles?: number;
  maxSizeBytes?: number;
  acceptedExtensions?: string[];
  disabled?: boolean;
}) {
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList?.length || disabled) return;
    const remaining = maxFiles - value.length;
    if (remaining <= 0) {
      toast.error('Maximum files reached');
      return;
    }

    setUploading(true);
    try {
      const next = [...value];
      for (const file of Array.from(fileList).slice(0, remaining)) {
        if (file.size > maxSizeBytes) {
          toast.error(`${file.name} exceeds the size limit`);
          continue;
        }
        if (acceptedExtensions.length) {
          const ext = file.name.split('.').pop()?.toLowerCase();
          if (!ext || !acceptedExtensions.map((e) => e.replace('.', '').toLowerCase()).includes(ext)) {
            toast.error(`${file.name} is not an accepted file type`);
            continue;
          }
        }
        const asset = await uploadFileAsset(file);
        next.push({
          assetId: asset.id,
          fileName: file.name,
          mimeType: file.type,
          size: file.size,
          url: asset.url,
        });
      }
      onChange(next);
    } catch {
      toast.error('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 border-l-2 border-blue-300 bg-slate-50 px-4 py-4">
        <Button type="button" variant="outline" disabled={disabled || uploading} asChild>
          <label className="cursor-pointer">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span className="ml-2">Choose files</span>
            <input
              type="file"
              className="sr-only"
              multiple={maxFiles > 1}
              onChange={(event) => void handleFiles(event.target.files)}
            />
          </label>
        </Button>
        <p className="text-xs text-muted-foreground">
          Up to {maxFiles} file{maxFiles === 1 ? '' : 's'} · max {(maxSizeBytes / (1024 * 1024)).toFixed(0)}MB each
        </p>
      </div>
      <ul className="space-y-2">
        {value.map((file) => (
          <li
            key={file.assetId}
            className="flex min-h-14 items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-4 py-2 text-sm"
          >
            <span className="truncate">{file.fileName}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove ${file.fileName}`}
              disabled={disabled}
              onClick={() => onChange(value.filter((entry) => entry.assetId !== file.assetId))}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
