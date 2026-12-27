import type { LocalRecord, LocalStore, RecordKind } from './localStore';

// AG-39 / OS-02: sends the records made on this phone to the server, and tries again
// by itself when that fails. Only type imports here, so the tests can run this file.

export type SendResult = {
  id: string;
  status: 'synced' | 'rejected' | 'error';
  code: number | null;
  reason: string | null;
};
export type SyncUser = { id: string; farmId: string; token: string };
export type SaveResult =
  | { status: 'synced' }
  | { status: 'pending' } // on the phone, will be sent later
  | { status: 'rejected'; code: number | null };
export type SyncState = {
  pending: number;
  rejected: number;
  version: number; // changes when records were added, sent or removed, so lists can reload
};

const BATCH = 50; // the server accepts at most 50 records per request
const FIRST_RETRY_MS = 15_000;
const LAST_RETRY_MS = 5 * 60_000;

/** 15 s, 30 s, 1 min, 2 min, 4 min, then every 5 min */
export const retryDelay = (failures: number) =>
  Math.min(FIRST_RETRY_MS * 2 ** Math.max(failures - 1, 0), LAST_RETRY_MS);

type Deps = {
  getStore: () => Promise<LocalStore | null>;
  /** Throws an Error with message NETWORK_ERROR, SERVER_ERROR, SESSION_INVALID or ACCESS_DENIED */
  send: (token: string, records: LocalRecord[]) => Promise<SendResult[]>;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
};

export function createSyncQueue({
  getStore,
  send,
  setTimer = (run, ms) => setTimeout(run, ms),
  clearTimer = (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
}: Deps) {
  let user: SyncUser | null = null;
  let state: SyncState = { pending: 0, rejected: 0, version: 0 };
  let failures = 0;
  let timer: unknown = null;
  let running: Promise<string> | null = null;
  let next: Promise<string> | null = null;
  const listeners = new Set<() => void>();

  const setState = (change: Partial<SyncState>) => {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  };

  const stopTimer = () => {
    if (timer !== null) clearTimer(timer);
    timer = null;
  };

  /** Counts again and tells the screens */
  async function changed(store: LocalStore): Promise<void> {
    const me = user;
    if (!me) return;
    const [pending, rejected] = await Promise.all([
      store.listRecords(me.id, 'pending'),
      store.listRecords(me.id, 'rejected'),
    ]);
    if (me.id !== user?.id) return;
    setState({ pending: pending.length, rejected: rejected.length, version: state.version + 1 });
  }

  /** Sends everything that is waiting. Returns 'OK' or the error code. Never throws. */
  async function sendAll(): Promise<string> {
    const me = user;
    let outcome = 'OK';
    let touched = false;
    try {
      const store = me && (await getStore());
      if (!me || !store) return 'OK';
      const tried = new Set<string>();
      while (user?.id === me.id) {
        const waiting = await store.listRecords(me.id, 'pending');
        const batch = waiting.filter((r) => !tried.has(r.id)).slice(0, BATCH);
        if (batch.length === 0) break;
        let results: SendResult[];
        try {
          results = await send(me.token, batch);
        } catch (e) {
          outcome = e instanceof Error ? e.message : 'SERVER_ERROR';
          break;
        }
        for (const record of batch) {
          tried.add(record.id);
          const result = results.find((r) => r.id === record.id);
          if (result?.status === 'synced') await store.deleteRecord(record.id);
          else if (result?.status === 'rejected') await store.rejectRecord(record.id, result.code, result.reason);
          else outcome = 'SERVER_ERROR'; // stays pending, sent again later
          touched ||= result?.status === 'synced' || result?.status === 'rejected';
        }
      }
      if (touched) await changed(store);
    } catch (e) {
      console.warn('Sync problem', e);
      outcome = 'SERVER_ERROR';
    }
    if (me && user?.id === me.id) plan(outcome);
    return outcome;
  }

  function plan(outcome: string) {
    stopTimer();
    failures = outcome === 'OK' ? 0 : failures + 1;
    // A new login (or another role) is needed first: trying again by itself is useless
    if (outcome === 'OK' || outcome === 'SESSION_INVALID' || outcome === 'ACCESS_DENIED') return;
    timer = setTimer(() => {
      timer = null;
      flush();
    }, retryDelay(failures));
  }

  /** One run at a time. A call during a run starts one more run after it, for new records. */
  function flush(): Promise<string> {
    if (!running) {
      running = sendAll().finally(() => {
        running = null;
      });
      return running;
    }
    next ??= running.then(() => {
      next = null;
      return flush();
    });
    return next;
  }

  return {
    /** Call after login or app start */
    start(next: SyncUser) {
      user = next;
      failures = 0;
      setState({ pending: 0, rejected: 0 });
      getStore()
        .then((store) => (store ? changed(store).then(flush) : undefined))
        .catch((e) => console.warn('Sync problem', e));
    },

    /** Call at logout. Waiting records stay on the phone for the next login of this user. */
    stop() {
      user = null;
      stopTimer();
      setState({ pending: 0, rejected: 0 });
    },

    /** The internet may be back (app opened again, a list was loaded): do not wait for the timer */
    wake() {
      if (!user || state.pending === 0 || running) return;
      stopTimer();
      failures = 0;
      flush();
    },

    flush,

    /**
     * Saves a record on the phone first and then tries to send it.
     * Returns null when nothing could be saved on this device (web, demo data, storage full).
     */
    async save(kind: RecordKind, parentId: string | null, payload: object): Promise<SaveResult | null> {
      const me = user;
      let store: LocalStore | null = null;
      let id = '';
      try {
        store = me && (await getStore());
        if (!me || !store) return null;
        id = (await store.addRecord({ userId: me.id, farmId: me.farmId, kind, parentId, payload })).id;
      } catch (e) {
        console.warn('Local storage problem', e);
        return null; // e.g. the phone is full: the caller sends it directly
      }
      await changed(store);
      const outcome = await flush();

      const record = await store.getRecord(id);
      if (!record) return { status: 'synced' };
      if (record.status === 'pending' && outcome !== 'ACCESS_DENIED') return { status: 'pending' };
      // Refused while the form is still open: the user corrects it there and saves again
      await store.deleteRecord(id);
      await changed(store);
      return { status: 'rejected', code: record.status === 'rejected' ? record.rejectCode : 403 };
    },

    /** Records of the user that are not on the server yet, oldest first */
    async listLocal(kind?: RecordKind): Promise<LocalRecord[]> {
      const me = user;
      const store = me && (await getStore());
      if (!me || !store) return [];
      const rows = [...(await store.listRecords(me.id, 'rejected')), ...(await store.listRecords(me.id, 'pending'))];
      return kind ? rows.filter((r) => r.kind === kind) : rows;
    },

    async retry(id: string): Promise<void> {
      const store = await getStore();
      if (!store) return;
      await store.retryRecord(id);
      await changed(store);
      await flush();
    },

    /** The user gives up on a rejected record */
    async remove(id: string): Promise<void> {
      const store = await getStore();
      if (!store) return;
      await store.deleteRecord(id);
      await changed(store);
    },

    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
