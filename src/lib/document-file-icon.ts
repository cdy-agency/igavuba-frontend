/** Static paths under `public/` for known document extensions. */
const EXTENSION_ICON: Record<string, string> = {
  pdf: '/pdf.png',
  doc: '/docs.png',
  docx: '/docx-file.png',
  xls: '/excel.png',
  xlsx: '/excel.png',
  csv: '/csv.png',
};

/** Office-style types without a dedicated asset — use the generic docs icon. */
const GENERIC_DOC_EXTENSIONS = new Set([
  'ppt',
  'pptx',
  'txt',
  'rtf',
  'odt',
  'ods',
  'odp',
  'zip',
]);

const IMAGE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'svg',
  'bmp',
  'heic',
  'avif',
]);

function basenameFromInput(fileNameOrUrl: string): string {
  const trimmed = fileNameOrUrl.trim();
  if (!trimmed) return '';

  try {
    if (trimmed.includes('://')) {
      const pathname = new URL(trimmed).pathname;
      const segment = pathname.split('/').filter(Boolean).pop();
      return segment ? decodeURIComponent(segment) : trimmed;
    }
  } catch {
    // fall through
  }

  const segment = trimmed.split('/').filter(Boolean).pop();
  return segment ? decodeURIComponent(segment) : trimmed;
}

export function isImageFileNameOrUrl(fileNameOrUrl: string): boolean {
  const ext = getFileExtension(fileNameOrUrl);
  return IMAGE_EXTENSIONS.has(ext);
}

export function getFileExtension(fileNameOrUrl: string): string {
  const base = basenameFromInput(fileNameOrUrl);
  const withoutQuery = base.split('?')[0] ?? base;
  const ext = withoutQuery.split('.').pop()?.toLowerCase() ?? '';
  if (!ext || ext === withoutQuery.toLowerCase()) return '';
  return ext;
}

/**
 * Returns a public URL for a document-type icon, or `null` for non-document assets (e.g. images).
 */
export function getDocumentIconSrc(fileNameOrUrl: string): string | null {
  const ext = getFileExtension(fileNameOrUrl);
  if (!ext) return '/docs.png';
  if (IMAGE_EXTENSIONS.has(ext)) return null;

  if (EXTENSION_ICON[ext]) {
    return EXTENSION_ICON[ext];
  }

  if (GENERIC_DOC_EXTENSIONS.has(ext)) {
    return '/docs.png';
  }

  return '/docs.png';
}