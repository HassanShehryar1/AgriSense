// AG-38 / OS-01: the tables on the phone and the functions that use them.
// No imports here, so the tests can run this file with a normal SQLite database.

/** The part of expo-sqlite's database that is used here */
export type Db = {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: (string | number | null)[]): Promise<{ changes: number }>;
  getFirstAsync<T>(sql: string, params: (string | number | null)[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params: (string | number | null)[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
};

// Each entry upgrades the database by one version. Never edit an old entry:
// phones that already have it will not run it again. Add a new one at the end.
const MIGRATIONS = [
  `
  -- Records made on this phone. They stay here until the server has them.
  CREATE TABLE local_records (
    id TEXT PRIMARY KEY NOT NULL,      -- UUID made on the phone, also used by the server
    user_id TEXT NOT NULL,
    farm_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('activity', 'feeding', 'health', 'stock_movement')),
    parent_id TEXT,                    -- the season, animal, group or stock item it belongs to
    payload TEXT NOT NULL,             -- the record as JSON
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'synced', 'rejected')),
    created_at TEXT NOT NULL
  );
  CREATE INDEX ix_local_records_user_status ON local_records (user_id, status, created_at);

  -- The last answer of the server for each list, to show without internet
  CREATE TABLE server_cache (
    user_id TEXT NOT NULL,
    key TEXT NOT NULL,
    body TEXT NOT NULL,
    saved_at TEXT NOT NULL,
    PRIMARY KEY (user_id, key)
  );
  `,
  `
  -- AG-39: why the server did not accept a record
  ALTER TABLE local_records ADD COLUMN reject_code INTEGER;
  ALTER TABLE local_records ADD COLUMN reject_reason TEXT;
  `,
];

/** Creates or upgrades the tables. Safe to run at every start. */
export async function migrate(db: Db): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    // All or nothing: a crash in the middle leaves the old version untouched
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

export type RecordKind = 'activity' | 'feeding' | 'health' | 'stock_movement';
export type RecordStatus = 'pending' | 'rejected';
export type LocalRecord<T = unknown> = {
  id: string;
  userId: string;
  farmId: string;
  kind: RecordKind;
  parentId: string | null;
  payload: T;
  status: RecordStatus;
  createdAt: string;
  // Only for rejected records: HTTP status (e.g. 409) and the server's explanation
  rejectCode: number | null;
  rejectReason: string | null;
};
export type NewRecord = Pick<LocalRecord, 'userId' | 'farmId' | 'kind' | 'parentId'> & { payload: object };

type RecordRow = {
  id: string;
  user_id: string;
  farm_id: string;
  kind: RecordKind;
  parent_id: string | null;
  payload: string;
  status: RecordStatus;
  created_at: string;
  reject_code: number | null;
  reject_reason: string | null;
};

const fromRow = (r: RecordRow): LocalRecord => ({
  id: r.id,
  userId: r.user_id,
  farmId: r.farm_id,
  kind: r.kind,
  parentId: r.parent_id,
  payload: JSON.parse(r.payload),
  status: r.status,
  createdAt: r.created_at,
  rejectCode: r.reject_code,
  rejectReason: r.reject_reason,
});

export type LocalStore = ReturnType<typeof createLocalStore>;

export function createLocalStore(db: Db, newId: () => string, now: () => Date = () => new Date()) {
  return {
    // ---------- Records made on this phone ----------

    /** Saves a record with a new ID. It is on the phone once this returns. */
    async addRecord(input: NewRecord): Promise<LocalRecord> {
      const record: LocalRecord = {
        ...input,
        id: newId(),
        status: 'pending',
        createdAt: now().toISOString(),
        rejectCode: null,
        rejectReason: null,
      };
      await db.runAsync(
        `INSERT INTO local_records (id, user_id, farm_id, kind, parent_id, payload, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.id,
          record.userId,
          record.farmId,
          record.kind,
          record.parentId,
          JSON.stringify(record.payload),
          record.status,
          record.createdAt,
        ]
      );
      return record;
    },

    /** Records of one user with this status, oldest first (the order they must be sent in) */
    async listRecords(userId: string, status: RecordStatus): Promise<LocalRecord[]> {
      const rows = await db.getAllAsync<RecordRow>(
        'SELECT * FROM local_records WHERE user_id = ? AND status = ? ORDER BY created_at, rowid',
        [userId, status]
      );
      return rows.map(fromRow);
    },

    async getRecord(id: string): Promise<LocalRecord | null> {
      const row = await db.getFirstAsync<RecordRow>('SELECT * FROM local_records WHERE id = ?', [id]);
      return row ? fromRow(row) : null;
    },

    /** The server will never accept this record as it is. The user decides what happens to it. */
    async rejectRecord(id: string, code: number | null, reason: string | null): Promise<void> {
      await db.runAsync(
        "UPDATE local_records SET status = 'rejected', reject_code = ?, reject_reason = ? WHERE id = ?",
        [code, reason, id]
      );
    },

    async retryRecord(id: string): Promise<void> {
      await db.runAsync(
        "UPDATE local_records SET status = 'pending', reject_code = NULL, reject_reason = NULL WHERE id = ?",
        [id]
      );
    },

    /** Only when the server has the record, or when the user deletes it */
    async deleteRecord(id: string): Promise<void> {
      await db.runAsync('DELETE FROM local_records WHERE id = ?', [id]);
    },

    // ---------- Saved server answers ----------

    async saveCache(userId: string, key: string, value: unknown): Promise<void> {
      await db.runAsync(
        `INSERT INTO server_cache (user_id, key, body, saved_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (user_id, key) DO UPDATE SET body = excluded.body, saved_at = excluded.saved_at`,
        [userId, key, JSON.stringify(value), now().toISOString()]
      );
    },

    async readCache<T>(userId: string, key: string): Promise<{ value: T; savedAt: string } | null> {
      const row = await db.getFirstAsync<{ body: string; saved_at: string }>(
        'SELECT body, saved_at FROM server_cache WHERE user_id = ? AND key = ?',
        [userId, key]
      );
      return row ? { value: JSON.parse(row.body) as T, savedAt: row.saved_at } : null;
    },

    /** Used at logout. Records that are not synced yet are never touched. */
    async clearCache(userId: string): Promise<void> {
      await db.runAsync('DELETE FROM server_cache WHERE user_id = ?', [userId]);
    },
  };
}
