export function buildLearnCoursePath(courseSlug: string) {
  return `/learn/${encodeURIComponent(courseSlug)}`;
}

export function buildLearnContentPath(courseSlug: string, contentId: string) {
  const params = new URLSearchParams({ contentId });
  return `${buildLearnCoursePath(courseSlug)}?${params.toString()}`;
}