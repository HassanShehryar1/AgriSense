import type { LocalStore } from './localStore';

// `expo start --web` is only used for quick checks: it works online, without local storage.
export async function getLocalStore(): Promise<LocalStore | null> {
  return null;
}
