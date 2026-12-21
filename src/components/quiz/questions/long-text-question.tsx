'use client';

import TiptapEditor from '@/components/editor/TiptapEditor';

export function LongTextQuestion({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <TiptapEditor
      name="essay-response"
      content={value}
      onChange={onChange}
      compact
      toolbar="minimal"
      allowInserts={false}
      stickyToolbar={false}
      isPreview={disabled}
      className="bg-background"
    />
  );
}