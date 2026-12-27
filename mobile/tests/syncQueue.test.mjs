// AG-39 / AG-40 (OS-02): the queue that sends records made offline. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './importTs.mjs';
import { openStore, skip } from './testDb.mjs';

const { createSyncQueue, retryDelay } = await importTs('../src/storage/syncQueue.ts');
const { addWaiting, stockAfter } = await importTs('../src/storage/mergeLocal.ts');

const USER = { id: 'u1', farmId: 'farm1', token: 'token1' };
const issue = (quantity) => ({ item_id: 'urea', movement_type: 'issue', quantity });
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

/** A phone and a server. `net` changes how the server behaves: ok, offline, lostAnswer, broken, 401, 403 */
async function setup() {
  const { store } = await openStore();
  const server = { net: 'ok', saved: new Map(), requests: [], reject: null };
  const timers = [];
  const queue = createSyncQueue({
    getStore: async () => store,
    send: async (token, records) => {
      server.requests.push(records.map((r) => r.payload.quantity));
      await null;
      if (server.net === 'offline') throw new Error('NETWORK_ERROR');
      if (server.net === '401') throw new Error('SESSION_INVALID');
      if (server.net === '403') throw new Error('ACCESS_DENIED');
      const results = records.map((r) => {
        if (server.net === 'broken') return { id: r.id, status: 'error', code: null, reason: null };
        if (server.reject === r.payload.quantity) return { id: r.id, status: 'rejected', code: 422, reason: 'Insufficient stock' };
        server.saved.set(r.id, r.payload); // same ID: saved once, like the real server
        return { id: r.id, status: 'synced', code: null, reason: null };
      });
      if (server.net === 'lostAnswer') throw new Error('NETWORK_ERROR');
      return results;
    },
    setTimer: (run, ms) => {
      const timer = { run, ms, active: true };
      timers.push(timer);
      return timer;
    },
    clearTimer: (timer) => {
      timer.active = false;
    },
  });
  queue.start(USER);
  await settle();
  const activeTimers = () => timers.filter((t) => t.active);
  const fireTimer = async () => {
    const [timer] = activeTimers();
    timer.active = false;
    timer.run();
    await settle();
  };
  const save = (quantity) => queue.save('stock_movement', 'urea', issue(quantity));
  return { store, server, queue, save, activeTimers, fireTimer };
}

test('online: a record is sent at once and leaves the phone', { skip }, async () => {
  const { server, queue, save } = await setup();
  assert.deepEqual(await save(5), { status: 'synced' });
  assert.equal(server.saved.size, 1);
  assert.deepEqual(await queue.listLocal(), []);
  assert.equal(queue.getState().pending, 0);
});

test('offline: records stay on the phone and are sent later, oldest first', { skip }, async () => {
  const { server, queue, save, fireTimer } = await setup();
  server.net = 'offline';
  assert.deepEqual(await save(1), { status: 'pending' });
  assert.deepEqual(await save(2), { status: 'pending' });
  assert.equal(queue.getState().pending, 2);
  server.net = 'ok';
  await fireTimer(); // nobody touched the phone
  assert.deepEqual(server.requests.at(-1), [1, 2]);
  assert.equal(server.saved.size, 2);
  assert.equal(queue.getState().pending, 0);
});

test('a lost answer never creates a second record', { skip }, async () => {
  const { server, queue, save, fireTimer } = await setup();
  server.net = 'lostAnswer'; // the server saves it, but the phone does not hear that
  assert.deepEqual(await save(5), { status: 'pending' });
  server.net = 'ok';
  await fireTimer();
  assert.equal(server.requests.length, 2); // sent twice
  assert.equal(server.saved.size, 1); // saved once, because the ID is the same
  assert.equal(queue.getState().pending, 0);
});

test('failed tries wait longer each time, up to 5 minutes', { skip }, async () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 20].map(retryDelay), [15e3, 30e3, 60e3, 120e3, 240e3, 300e3, 300e3]);
  const { server, save, activeTimers, fireTimer } = await setup();
  server.net = 'offline';
  await save(1);
  assert.deepEqual(activeTimers().map((t) => t.ms), [15e3]);
  await fireTimer();
  assert.deepEqual(activeTimers().map((t) => t.ms), [30e3]); // always one timer
});

test('when the internet is back the queue does not wait for the timer', { skip }, async () => {
  const { server, queue, save, activeTimers } = await setup();
  server.net = 'offline';
  await save(1);
  server.net = 'ok';
  queue.wake();
  await settle();
  assert.equal(server.saved.size, 1);
  assert.equal(activeTimers().length, 0);
});

test('a problem on the server keeps the record for later', { skip }, async () => {
  const { server, queue, save, fireTimer } = await setup();
  server.net = 'broken';
  assert.deepEqual(await save(5), { status: 'pending' });
  server.net = 'ok';
  await fireTimer();
  assert.equal(server.saved.size, 1);
  assert.equal(queue.getState().pending, 0);
});

test('refused while the form is open: the form shows it and nothing stays behind', { skip }, async () => {
  const { server, queue, save } = await setup();
  server.reject = 500;
  assert.deepEqual(await save(500), { status: 'rejected', code: 422 });
  assert.deepEqual(await queue.listLocal(), []);
});

test('refused later: kept with the reason, not sent again by itself, others go through', { skip }, async () => {
  const { server, queue, save, fireTimer } = await setup();
  server.net = 'offline';
  await save(500);
  await save(5);
  server.net = 'ok';
  server.reject = 500;
  await fireTimer();
  assert.deepEqual([queue.getState().pending, queue.getState().rejected], [0, 1]);
  const [record] = await queue.listLocal();
  assert.deepEqual([record.status, record.rejectCode, record.rejectReason], ['rejected', 422, 'Insufficient stock']);
  const requests = server.requests.length;
  await queue.flush();
  assert.equal(server.requests.length, requests);
  // the user can try again...
  server.reject = null;
  await queue.retry(record.id);
  assert.equal(server.saved.size, 2);
  assert.equal(queue.getState().rejected, 0);
});

test('the user can delete a refused record', { skip }, async () => {
  const { server, queue, save, fireTimer } = await setup();
  server.net = 'offline';
  await save(500);
  server.net = 'ok';
  server.reject = 500;
  await fireTimer();
  await queue.remove((await queue.listLocal())[0].id);
  assert.equal(queue.getState().rejected, 0);
  assert.deepEqual(await queue.listLocal(), []);
});

test('many records are sent in groups of 50', { skip }, async () => {
  const { store, server, queue } = await setup();
  for (let i = 0; i < 120; i++) {
    await store.addRecord({ userId: 'u1', farmId: 'farm1', kind: 'stock_movement', parentId: 'urea', payload: issue(i) });
  }
  await queue.flush();
  assert.deepEqual(server.requests.map((r) => r.length), [50, 50, 20]);
  assert.equal(server.saved.size, 120);
});

test('records saved at the same moment are all sent once', { skip }, async () => {
  const { server, save } = await setup();
  const results = await Promise.all([save(1), save(2), save(3)]);
  assert.deepEqual(results.map((r) => r.status), ['synced', 'synced', 'synced']);
  assert.equal(server.saved.size, 3);
});

test('an expired login keeps the records and stops trying until the next login', { skip }, async () => {
  const { server, queue, save, activeTimers } = await setup();
  server.net = '401';
  assert.deepEqual(await save(5), { status: 'pending' });
  assert.equal(activeTimers().length, 0);
  queue.stop();
  assert.equal(queue.getState().pending, 0); // nothing shown after logout
  server.net = 'ok';
  queue.start({ ...USER, token: 'token2' });
  await settle();
  assert.equal(server.saved.size, 1);
});

test('records of one user are never sent with the login of another', { skip }, async () => {
  const { server, queue, save } = await setup();
  server.net = 'offline';
  await save(5);
  queue.stop();
  server.net = 'ok';
  const before = server.requests.length;
  queue.start({ id: 'u2', farmId: 'farm2', token: 'token2' });
  await settle();
  assert.equal(server.requests.length, before);
  assert.deepEqual(await queue.listLocal(), []);
});

test('a user who may not add records gets the error in the form', { skip }, async () => {
  const { server, queue, save } = await setup();
  server.net = '403';
  assert.deepEqual(await save(5), { status: 'rejected', code: 403 });
  assert.deepEqual(await queue.listLocal(), []);
});

test('when the phone storage fails, the form sends the record directly', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const queue = createSyncQueue({ getStore: () => Promise.reject(new Error('disk full')), send: async () => [] });
  queue.start(USER);
  assert.equal(await queue.save('stock_movement', 'urea', issue(1)), null);
  queue.stop();
});

test('waiting records are shown in the list once', () => {
  const local = [
    { id: 'a', status: 'pending' },
    { id: 'b', status: 'pending' }, // the server already has it
    { id: 'c', status: 'rejected' },
  ];
  const rows = addWaiting([{ id: 'b' }], local, (r) => ({ id: r.id, waiting: true }));
  assert.deepEqual(rows, [{ id: 'b' }, { id: 'a', waiting: true }]);
});

test('stock includes the movements that are still on the phone', () => {
  const m = (movement_type, quantity, item_id = 'urea', status = 'pending') => ({ status, payload: { item_id, movement_type, quantity } });
  assert.equal(stockAfter('100.000', 'urea', [m('issue', 30), m('receive', 5.5), m('waste', 1)]), '74.5');
  assert.equal(stockAfter('100.000', 'urea', [m('issue', 30), m('adjustment', 50), m('issue', 10)]), '40');
  assert.equal(stockAfter('100.000', 'urea', [m('issue', 30, 'seed'), m('issue', 30, 'urea', 'rejected')]), '100');
});
