import type { LocalStore } from './localStore';

// AG-38 / OS-01: reads from the server, and from the phone when there is no internet.
// Only type imports here, so the tests can run this file.

export function createOfflineReader(getStore: () => Promise<LocalStore | null>) {
  let userId: string | null = null;
  // When the data on screen was saved, or null while the server can be reached
  let offlineSince: string | null = null;
  const listeners = new Set<() => void>();

  const setOfflineSince = (next: string | null) => {
    if (next === offlineSince) return;
    offlineSince = next;
    listeners.forEach((listener) => listener());
  };

  /** Storage problems must never stop the app from working online */
  async function tryStore<T>(use: (store: LocalStore) => Promise<T>): Promise<T | null> {
    try {
      const store = await getStore();
      return store ? await use(store) : null;
    } catch (e) {
      console.warn('Local storage problem', e);
      return null;
    }
  }

  return {
    /** Call this before showing the screens of a user, and with null after logout */
    setUser(next: string | null) {
      userId = next;
      setOfflineSince(null);
    },

    async clearUserCache(): Promise<void> {
      const owner = userId;
      if (owner) await tryStore((store) => store.clearCache(owner));
    },

    /** Runs `fetcher`. Without internet it returns the last saved answer for `key`, if there is one. */
    async read<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
      const owner = userId;
      try {
        const value = await fetcher();
        if (owner && owner === userId) {
          setOfflineSince(null);
          await tryStore((store) => store.saveCache(owner, key, value));
        }
        return value;
      } catch (e) {
        // Other errors (no access, not found...) are real answers of the server
        if (!(e instanceof Error) || e.message !== 'NETWORK_ERROR' || !owner) throw e;
        const saved = await tryStore((store) => store.readCache<T>(owner, key));
        if (!saved || owner !== userId) throw e;
        // A screen can read several lists: show the time of the oldest one
        setOfflineSince(offlineSince && offlineSince < saved.savedAt ? offlineSince : saved.savedAt);
        return saved.value;
      }
    },

    getOfflineSince: () => offlineSince,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
