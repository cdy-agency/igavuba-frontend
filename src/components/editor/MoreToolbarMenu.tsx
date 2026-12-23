'use client';

import type { Editor } from '@tiptap/core';
import {
  CheckSquare,
  FileCode,
  Minus,
  MoreHorizontal,
  Quote,
  RemoveFormatting,
} from 'lucide-react';
import { useState, type ComponentType } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ToolbarDivider, ToolbarGroup, ToolbarIconButton } from '@/components/editor/toolbar-primitives';

interface MoreToolbarMenuProps {
  editor: Editor;
  showMediaUploads?: boolean;
  onUploadError?: (error: string) => void;
  ImageUpload: ComponentType<{
    onAddImage: (url: string, title: string) => void;
    onUploadError?: (error: string) => void;
  }>;
  VideoUpload: ComponentType<{
    onAddVideo: (url: string, title: string) => void;
    onUploadError?: (error: string) => void;
  }>;
  TableMenu: ComponentType<{ editor: Editor }>;
  LineSpacingButton: ComponentType<{ editor: Editor }>;
  onAddImage: (url: string, title: string) => void;
  onAddVideo: (url: string, title: string) => void;
}

export function MoreToolbarMenu({
  editor,
  showMediaUploads,
  onUploadError,
  ImageUpload,
  VideoUpload,
  TableMenu,
  LineSpacingButton,
  onAddImage,
  onAddVideo,
}: MoreToolbarMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="More formatting and insert options"
          onMouseDown={(event) => event.preventDefault()}
          className={[
            'ml-auto inline-flex h-7 shrink-0 items-center gap-1 rounded px-2 text-xs font-medium',
            'hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            open ? 'bg-primary/10 text-primary' : 'text-foreground',
          ].join(' ')}
        >
          <MoreHorizontal className="h-3.5 w-3.5" aria-hidden />
          More
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        data-editor-popover
        className="flex w-auto max-w-[min(100vw-2rem,28rem)] flex-wrap items-center gap-0.5 p-1.5"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <ToolbarGroup>
          <TableMenu editor={editor} />
          <LineSpacingButton editor={editor} />
        </ToolbarGroup>
        <ToolbarDivider />
        <ToolbarGroup>
          <ToolbarIconButton
            title="Checklist"
            active={editor.isActive('taskList')}
            onClick={() => editor.chain().focus().toggleTaskList().run()}
          >
            <CheckSquare className="h-3.5 w-3.5" />
          </ToolbarIconButton>
          <ToolbarIconButton
            title="Blockquote"
            active={editor.isActive('blockquote')}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            <Quote className="h-3.5 w-3.5" />
          </ToolbarIconButton>
          <ToolbarIconButton
            title="Code block"
            active={editor.isActive('codeBlock')}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          >
            <FileCode className="h-3.5 w-3.5" />
          </ToolbarIconButton>
          <ToolbarIconButton
            title="Horizontal divider"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
          >
            <Minus className="h-3.5 w-3.5" />
          </ToolbarIconButton>
        </ToolbarGroup>
        {showMediaUploads ? (
          <>
            <ToolbarDivider />
            <ToolbarGroup>
              <ImageUpload onAddImage={onAddImage} onUploadError={onUploadError} />
              <VideoUpload onAddVideo={onAddVideo} onUploadError={onUploadError} />
            </ToolbarGroup>
          </>
        ) : null}
        <ToolbarDivider />
        <ToolbarIconButton
          title="Clear formatting"
          onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
        >
          <RemoveFormatting className="h-3.5 w-3.5" />
        </ToolbarIconButton>
      </PopoverContent>
    </Popover>
  );
}