import { useSyncExternalStore } from 'react';
import { API_BASE_URL, REQUEST_TIMEOUT_MS, USE_FAKE_API } from '../config';
import { getLocalStore } from './database';
import type { LocalRecord } from './localStore';
import { createSyncQueue } from './syncQueue';
import type { SendResult } from './syncQueue';

// AG-39: calls POST /sync
async function send(token: string, records: LocalRecord[]): Promise<SendResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}/sync`, {
      method: 'POST',
      signal: controller.signal,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ records: records.map((r) => ({ id: r.id, kind: r.kind, data: r.payload })) }),
    }).catch(() => {
      throw new Error('NETWORK_ERROR');
    });
    if (res.status === 401) throw new Error('SESSION_INVALID');
    if (res.status === 403) throw new Error('ACCESS_DENIED');
    if (!res.ok) throw new Error('SERVER_ERROR');
    return ((await res.json()) as { results: SendResult[] }).results;
  } finally {
    clearTimeout(timer);
  }
}

export const syncQueue = createSyncQueue({
  getStore: async () => (USE_FAKE_API ? null : getLocalStore()),
  send,
});

export const useSyncState = () => useSyncExternalStore(syncQueue.subscribe, syncQueue.getState);
