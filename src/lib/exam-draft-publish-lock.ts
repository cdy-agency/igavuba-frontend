const LOCK_PREFIX = 'lms-instructor-course-publish-lock:';
const LOCK_TTL_MS = 120_000;

type PublishLockRecord = {
  ownerId: string;
  token: string;
  expiresAt: number;
};

function lockKey(courseId: string): string {
  return `${LOCK_PREFIX}${courseId}`;
}

function readLock(courseId: string): PublishLockRecord | null {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(lockKey(courseId));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PublishLockRecord;
    if (!parsed.expiresAt || parsed.expiresAt <= Date.now()) {
      localStorage.removeItem(lockKey(courseId));
      return null;
    }
    return parsed;
  } catch {
    localStorage.removeItem(lockKey(courseId));
    return null;
  }
}

/**
 * Best-effort cross-tab coordination only (read–modify–write on localStorage is not atomic).
 * Concurrent tabs or stale locks can still race; server-side revision checkpoints are authoritative.
 */
export function tryAcquireCoursePublishLock(
  userId: string,
  courseId: string,
): { token: string; release: () => void } | null {
  if (typeof localStorage === 'undefined') {
    return { token: 'noop', release: () => undefined };
  }

  const existing = readLock(courseId);
  const token = `${userId}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
  const record: PublishLockRecord = {
    ownerId: userId,
    token,
    expiresAt: Date.now() + LOCK_TTL_MS,
  };

  if (existing && existing.ownerId !== userId) {
    return null;
  }

  localStorage.setItem(lockKey(courseId), JSON.stringify(record));
  const confirmed = readLock(courseId);
  if (!confirmed || confirmed.token !== token) {
    return null;
  }

  return {
    token,
    release: () => {
      const current = readLock(courseId);
      if (current?.token === token) {
        localStorage.removeItem(lockKey(courseId));
      }
    },
  };
}