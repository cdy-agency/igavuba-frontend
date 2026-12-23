/** Prevents auto-starting a new draft immediately after a successful publish/approve. */
const COOLDOWN_MS = 25_000;

const autoDraftBlockedUntil = new Map<string, number>();

export function markCourseRevisionPublishSettled(courseId: string): void {
  autoDraftBlockedUntil.set(courseId, Date.now() + COOLDOWN_MS);
}

export function clearCourseRevisionPublishGuard(courseId: string): void {
  autoDraftBlockedUntil.delete(courseId);
}

export function shouldBlockAutoStartDraft(courseId: string): boolean {
  const until = autoDraftBlockedUntil.get(courseId);
  if (!until) {
    return false;
  }
  if (Date.now() > until) {
    autoDraftBlockedUntil.delete(courseId);
    return false;
  }
  return true;
}

export function getCourseRevisionPublishGuardRemainingMs(courseId: string): number {
  const until = autoDraftBlockedUntil.get(courseId);
  if (!until) {
    return 0;
  }
  const remaining = until - Date.now();
  if (remaining <= 0) {
    autoDraftBlockedUntil.delete(courseId);
    return 0;
  }
  return remaining;
}