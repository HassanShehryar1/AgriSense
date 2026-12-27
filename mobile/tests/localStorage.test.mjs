// AG-38 / OS-01: the database on the phone. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { importTs } from './importTs.mjs';
import { openDb, openStore, skip } from './testDb.mjs';

const { migrate } = await importTs('../src/storage/localStore.ts');
const { createOfflineReader } = await importTs('../src/storage/offlineReader.ts');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const irrigation = (userId = 'u1') => ({
  userId,
  farmId: 'farm1',
  kind: 'activity',
  parentId: 'season1',
  payload: { activity_type: 'irrigation', note: "نہر کا پانی, it's fine" },
});
const offlineError = () => Promise.reject(new Error('NETWORK_ERROR'));

test('every record gets its own UUID and starts as pending', { skip }, async () => {
  const { store } = await openStore();
  const a = await store.addRecord(irrigation());
  const b = await store.addRecord(irrigation());
  assert.match(a.id, UUID);
  assert.notEqual(a.id, b.id);
  const saved = await store.listRecords('u1', 'pending');
  assert.deepEqual(saved, [a, b]); // oldest first, Urdu text and quotes unchanged
});

test('records are still there after the app is closed and opened again', { skip }, async () => {
  const path = join(mkdtempSync(join(tmpdir(), 'agrisense-db-')), 'test.db');
  const first = await openStore(path);
  const record = await first.store.addRecord(irrigation());
  first.db.raw.close();
  const second = await openStore(path); // runs migrate() again
  assert.deepEqual(await second.store.listRecords('u1', 'pending'), [record]);
  second.db.raw.close();
});

test('users of one phone do not see each other’s data', { skip }, async () => {
  const { store } = await openStore();
  await store.addRecord(irrigation('u1'));
  await store.saveCache('u1', 'fields', ['Field 1']);
  assert.equal((await store.listRecords('u2', 'pending')).length, 0);
  assert.equal(await store.readCache('u2', 'fields'), null);
});

test('logout removes saved lists but never records that are not synced', { skip }, async () => {
  const { store } = await openStore();
  await store.addRecord(irrigation());
  await store.saveCache('u1', 'fields', ['Field 1']);
  const reader = createOfflineReader(async () => store);
  reader.setUser('u1');
  await reader.clearUserCache();
  assert.equal(await store.readCache('u1', 'fields'), null);
  assert.equal((await store.listRecords('u1', 'pending')).length, 1);
});

test('a failed upgrade changes nothing', { skip }, async () => {
  const db = openDb();
  const exec = db.execAsync;
  db.execAsync = async (sql) => {
    if (sql.startsWith('PRAGMA user_version =')) throw new Error('phone switched off');
    return exec(sql);
  };
  await assert.rejects(migrate(db));
  assert.equal(db.raw.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'").get().n, 0);
  db.execAsync = exec;
  await migrate(db); // works the next time
  assert.equal(db.raw.prepare('PRAGMA user_version').get().user_version, 2);
});

test('without internet the last saved list is shown, with its time', { skip }, async () => {
  const { store } = await openStore();
  const reader = createOfflineReader(async () => store);
  reader.setUser('u1');
  await reader.read('fields', async () => ['Field 1']);
  assert.equal(reader.getOfflineSince(), null);
  assert.deepEqual(await reader.read('fields', offlineError), ['Field 1']);
  assert.ok(reader.getOfflineSince());
  await reader.read('fields', async () => ['Field 1', 'Field 2']); // internet is back
  assert.equal(reader.getOfflineSince(), null);
  assert.deepEqual(await reader.read('fields', offlineError), ['Field 1', 'Field 2']);
});

test('a list that was never opened still gives the network error', { skip }, async () => {
  const { store } = await openStore();
  const reader = createOfflineReader(async () => store);
  reader.setUser('u1');
  await assert.rejects(reader.read('fields', offlineError), { message: 'NETWORK_ERROR' });
});

test('errors sent by the server are not hidden by saved data', { skip }, async () => {
  const { store } = await openStore();
  const reader = createOfflineReader(async () => store);
  reader.setUser('u1');
  await reader.read('fields', async () => ['Field 1']);
  await assert.rejects(reader.read('fields', () => Promise.reject(new Error('ACCESS_DENIED'))), {
    message: 'ACCESS_DENIED',
  });
});

test('the app keeps working online when the phone storage fails', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const reader = createOfflineReader(() => Promise.reject(new Error('disk full')));
  reader.setUser('u1');
  assert.deepEqual(await reader.read('fields', async () => ['Field 1']), ['Field 1']);
});

test('an answer that arrives after logout is not saved', { skip }, async () => {
  const { store } = await openStore();
  const reader = createOfflineReader(async () => store);
  reader.setUser('u1');
  await reader.read('fields', async () => {
    reader.setUser(null);
    return ['Field 1'];
  });
  assert.equal(await store.readCache('u1', 'fields'), null);
});
