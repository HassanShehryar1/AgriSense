import { randomUUID } from 'expo-crypto';
import { openDatabaseAsync } from 'expo-sqlite';
import { createLocalStore, migrate } from './localStore';
import type { LocalStore } from './localStore';

let opening: Promise<LocalStore> | null = null;

async function open(): Promise<LocalStore> {
  const db = await openDatabaseAsync('agrisense.db');
  await db.execAsync('PRAGMA journal_mode = WAL');
  await migrate(db);
  return createLocalStore(db, randomUUID);
}

/** The database on this phone. It is opened once and shared by the whole app. */
export function getLocalStore(): Promise<LocalStore | null> {
  opening ??= open().catch((e) => {
    opening = null; // try again next time
    throw e;
  });
  return opening;
}
