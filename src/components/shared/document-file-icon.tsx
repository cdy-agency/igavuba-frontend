import Image from 'next/image';
import { FileImage, FileText } from 'lucide-react';
import {
  getDocumentIconSrc,
  isImageFileNameOrUrl,
} from '@/lib/document-file-icon';
import { cn } from '@/lib/utils';

interface DocumentFileIconProps {
  fileNameOrUrl: string;
  size?: number;
  className?: string;
  /** When true, omit the default tinted background wrapper. */
  bare?: boolean;
}

export function DocumentFileIcon({
  fileNameOrUrl,
  size = 32,
  className,
  bare = false,
}: DocumentFileIconProps) {
  const iconSrc = getDocumentIconSrc(fileNameOrUrl);
  const isImage = isImageFileNameOrUrl(fileNameOrUrl);

  const glyph =
    iconSrc != null ? (
      <Image
        src={iconSrc}
        alt=""
        width={size}
        height={size}
        className={cn('shrink-0 object-contain', className)}
        aria-hidden
      />
    ) : isImage ? (
      <FileImage
        className={cn('shrink-0 text-primary', className)}
        style={{ width: size, height: size }}
        aria-hidden
      />
    ) : (
      <FileText
        className={cn('shrink-0 text-primary', className)}
        style={{ width: size, height: size }}
        aria-hidden
      />
    );

  if (bare) {
    return glyph;
  }

  const box = Math.round(size * 1.125);

  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-lg bg-muted/40"
      style={{ width: box, height: box }}
    >
      {glyph}
    </span>
  );
}