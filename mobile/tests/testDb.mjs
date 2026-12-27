// A real SQLite database for the tests: the one inside Node (22.13 or newer), in place of expo-sqlite.
import { randomUUID } from 'node:crypto';
import { importTs } from './importTs.mjs';

const { createLocalStore, migrate } = await importTs('../src/storage/localStore.ts');
const sqlite = await import('node:sqlite').catch(() => null);
export const skip = sqlite ? false : 'this Node version has no SQLite';

/** Same functions as the expo-sqlite database */
export function openDb(path = ':memory:') {
  const raw = new sqlite.DatabaseSync(path);
  return {
    raw,
    execAsync: async (sql) => raw.exec(sql),
    runAsync: async (sql, params) => raw.prepare(sql).run(...params),
    getFirstAsync: async (sql, params) => raw.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql, params) => raw.prepare(sql).all(...params),
    withTransactionAsync: async (task) => {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

export async function openStore(path) {
  const db = openDb(path);
  await migrate(db);
  return { db, store: createLocalStore(db, randomUUID) };
}
