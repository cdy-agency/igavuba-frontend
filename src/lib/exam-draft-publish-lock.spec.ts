import { tryAcquireCoursePublishLock } from './exam-draft-publish-lock';

function installMemoryLocalStorage(): void {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => store.clear(),
    },
    configurable: true,
  });
}

describe('exam-draft-publish-lock', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
    localStorage.clear();
  });

  it('blocks a second owner until the lock is released', () => {
    const first = tryAcquireCoursePublishLock('user-a', 'course-1');
    expect(first).not.toBeNull();
    const second = tryAcquireCoursePublishLock('user-b', 'course-1');
    expect(second).toBeNull();
    first?.release();
    const third = tryAcquireCoursePublishLock('user-b', 'course-1');
    expect(third).not.toBeNull();
    third?.release();
  });
});