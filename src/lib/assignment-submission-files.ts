export function getSubmissionFileUrls(submission: {
  fileUrls?: string[] | null;
  fileUrl?: string | null;
}): string[] {
  if (submission.fileUrls?.length) {
    return submission.fileUrls;
  }
  if (submission.fileUrl?.trim()) {
    return [submission.fileUrl.trim()];
  }
  return [];
}

export function fileNameFromUrl(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    const segment = pathname.split('/').filter(Boolean).pop();
    return segment ? decodeURIComponent(segment) : 'Uploaded file';
  } catch {
    return 'Uploaded file';
  }
}