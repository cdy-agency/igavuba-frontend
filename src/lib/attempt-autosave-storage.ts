import type { ExamAutosaveSnapshot } from '@/types/attempt-autosave';

const DB_NAME = 'oazis-attempt-autosave';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';

function isBrowser() {
  return typeof window !== 'undefined';
}

function localStorageKey(attemptId: string) {
  return `oazis:attempt-autosave:${attemptId}`;
}

function openDb(): Promise<IDBDatabase | null> {
  if (!isBrowser() || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => resolve(null);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'attemptId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

export async function writeAttemptAutosaveSnapshot(snapshot: ExamAutosaveSnapshot) {
  if (!isBrowser()) return;

  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.objectStore(STORE_NAME).put(snapshot);
      });
      db.close();
      return;
    } catch {
      db.close();
    }
  }

  try {
    window.localStorage.setItem(localStorageKey(snapshot.attemptId), JSON.stringify(snapshot));
  } catch {
    // best effort
  }
}

export async function readAttemptAutosaveSnapshot(
  attemptId: string,
): Promise<ExamAutosaveSnapshot | null> {
  if (!isBrowser()) return null;

  const db = await openDb();
  if (db) {
    try {
      const snapshot = await new Promise<ExamAutosaveSnapshot | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        tx.onerror = () => reject(tx.error);
        const request = tx.objectStore(STORE_NAME).get(attemptId);
        request.onsuccess = () => {
          resolve((request.result as ExamAutosaveSnapshot | undefined) ?? null);
        };
        request.onerror = () => reject(request.error);
      });
      db.close();
      if (snapshot) return snapshot;
    } catch {
      db.close();
    }
  }

  try {
    const raw = window.localStorage.getItem(localStorageKey(attemptId));
    if (!raw) return null;
    return JSON.parse(raw) as ExamAutosaveSnapshot;
  } catch {
    return null;
  }
}

export async function findAttemptAutosaveSnapshotByQuiz(
  quizId: string,
  userId: string,
): Promise<ExamAutosaveSnapshot | null> {
  if (!isBrowser()) return null;

  const db = await openDb();
  if (db) {
    try {
      const snapshots = await new Promise<ExamAutosaveSnapshot[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        tx.onerror = () => reject(tx.error);
        const request = tx.objectStore(STORE_NAME).getAll();
        request.onsuccess = () => {
          resolve((request.result as ExamAutosaveSnapshot[]) ?? []);
        };
        request.onerror = () => reject(request.error);
      });
      db.close();
      const matches = snapshots
        .filter((entry) => entry.quizId === quizId && entry.userId === userId)
        .sort((a, b) => b.clientRevision - a.clientRevision);
      if (matches[0]) return matches[0];
    } catch {
      db.close();
    }
  }

  try {
    const prefix = 'oazis:attempt-autosave:';
    let latest: ExamAutosaveSnapshot | null = null;
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as ExamAutosaveSnapshot;
        if (parsed.quizId !== quizId || parsed.userId !== userId) continue;
        if (!latest || parsed.clientRevision > latest.clientRevision) {
          latest = parsed;
        }
      } catch {
        continue;
      }
    }
    return latest;
  } catch {
    return null;
  }
}

export async function clearAttemptAutosaveSnapshot(attemptId: string) {
  if (!isBrowser()) return;

  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.objectStore(STORE_NAME).delete(attemptId);
      });
    } catch {
      // ignore
    }
    db.close();
  }

  try {
    window.localStorage.removeItem(localStorageKey(attemptId));
  } catch {
    // ignore
  }
}