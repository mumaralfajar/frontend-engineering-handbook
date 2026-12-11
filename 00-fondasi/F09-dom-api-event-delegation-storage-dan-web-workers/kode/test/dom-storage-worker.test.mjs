// File: test/dom-storage-worker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  batchDomOperations,
  createSafeStorageStore,
  detectLayoutThrashing,
  dispatchDelegatedEvent,
} from '../src/dom-patterns.mjs';
import { createDomLabServer } from '../src/server.mjs';
import { runSummaryInWorker } from '../src/worker-runner.mjs';

function createMemoryStorage({ failQuota = false } = {}) {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (failQuota) {
        const err = new Error('Storage penuh');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(k, String(v));
    },
    removeItem: (k) => map.delete(k),
    dump: () => map,
  };
}

test('detectLayoutThrashing dan batchDomOperations menghilangkan write->read interleaved', () => {
  const mixed = [
    { type: 'write', prop: 'width' },
    { type: 'read', prop: 'offsetWidth' },
    { type: 'write', prop: 'height' },
    { type: 'read', prop: 'offsetHeight' },
  ];
  const before = detectLayoutThrashing(mixed);
  assert.equal(before.hasThrashing, true);
  assert.equal(before.thrashingCount, 2);

  const batched = batchDomOperations(mixed);
  const after = detectLayoutThrashing(batched);
  assert.equal(after.hasThrashing, false);
  assert.equal(after.thrashingCount, 0);
});

test('dispatchDelegatedEvent menjalankan fase Capture -> Target -> Bubble dan closest dataset', () => {
  const pathNodes = [
    { id: 'doc', dataset: {} },
    { id: 'ul-list', dataset: {} },
    { id: 'btn-delete', dataset: { action: 'delete-row' } },
    { id: 'icon-span', dataset: {} },
  ];

  const full = dispatchDelegatedEvent({
    pathFromRoot: pathNodes,
    captureListeners: { doc: true, 'ul-list': true },
    bubbleListeners: { 'ul-list': true, doc: true },
  });
  assert.deepEqual(full.trace, [
    'capture:doc',
    'capture:ul-list',
    'bubble:ul-list',
    'bubble:doc',
  ]);
  assert.deepEqual(full.matchedDelegatedNode, { id: 'btn-delete', action: 'delete-row' });

  const stopped = dispatchDelegatedEvent({
    pathFromRoot: pathNodes,
    captureListeners: { doc: true },
    bubbleListeners: { 'ul-list': true, doc: true },
    stopPropagationOn: 'bubble:ul-list',
  });
  assert.equal(stopped.propagationStopped, true);
  assert.deepEqual(stopped.trace, ['capture:doc', 'bubble:ul-list']);
});

test('createSafeStorageStore menyimpan schema berversi, pulih dari JSON rusak, dan mengisolasi versi lama', () => {
  const mem = createMemoryStorage();
  const storeV1 = createSafeStorageStore(mem, { namespace: 'nm', schemaVersion: 1 });
  assert.deepEqual(storeV1.set('pref', { theme: 'dark' }), { ok: true, errorCode: null });
  assert.deepEqual(storeV1.get('pref'), { theme: 'dark' });

  mem.setItem('nm:corrupt', '{bukan-json');
  assert.deepEqual(storeV1.get('corrupt', { default: true }), { default: true });
  assert.equal(mem.getItem('nm:corrupt'), null);

  const storeV2 = createSafeStorageStore(mem, { namespace: 'nm', schemaVersion: 2 });
  assert.equal(storeV2.get('pref', 'fallback'), 'fallback');
});

test('createSafeStorageStore menangani QuotaExceededError dan memblokir kunci rahasia/token', () => {
  const fullStorage = createMemoryStorage({ failQuota: true });
  const store = createSafeStorageStore(fullStorage);
  assert.deepEqual(store.set('draft', { step: 2 }), {
    ok: false,
    errorCode: 'QUOTA_EXCEEDED',
  });

  assert.throws(() => store.set('access_token', 'abc'), /Ditolak menyimpan kunci sensitif/);
  assert.throws(() => store.get('user_password'), /Ditolak menyimpan kunci sensitif/);
});

test('runSummaryInWorker mengeksekusi komputasi array di node:worker_threads terpisah', async () => {
  const summary = await runSummaryInWorker([
    { category: 'pangan', amountIdr: 250000 },
    { category: 'elektronik', amountIdr: 1500000 },
    { category: 'pangan', amountIdr: 100000 },
  ]);

  assert.equal(summary.count, 3);
  assert.equal(summary.totalIdr, 1850000);
  assert.equal(summary.highValueCount, 1);
  assert.deepEqual(summary.byCategory, { pangan: 350000, elektronik: 1500000 });
});

test('runSummaryInWorker meneruskan error worker dan memicu TimeoutError bila melewati timeoutMs', async () => {
  await assert.rejects(() => runSummaryInWorker('bukan-array'), /wajib berupa array/);
  await assert.rejects(
    () =>
      runSummaryInWorker([{ category: 'uji', amountIdr: 5000 }], {
        timeoutMs: 30,
        simulateDelayMs: 400,
      }),
    (err) => err.name === 'TimeoutError',
  );
});

test('server DOM F09 menyajikan health check, app.js, calc-worker.js, memblokir traversal & method bukan GET', async (t) => {
  const server = createDomLabServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(
    () =>
      new Promise((resolve) => {
        server.closeAllConnections?.();
        server.close(resolve);
      }),
  );

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const health = await (await fetch(`${baseUrl}/health`)).json();
  assert.equal(health.module, 'F09');

  const doubleSlash = await fetch(`${baseUrl}//`);
  assert.equal(doubleSlash.status, 200);
  assert.match(await doubleSlash.text(), /DocumentFragment/);

  const methodNotAllowed = await fetch(`${baseUrl}/`, { method: 'POST' });
  assert.equal(methodNotAllowed.status, 405);
  assert.match((await methodNotAllowed.json()).error, /tidak diizinkan/i);

  const workerJs = await fetch(`${baseUrl}/calc-worker.js`);
  assert.equal(workerJs.status, 200);
  assert.match(workerJs.headers.get('content-type'), /javascript/);
  assert.match(await workerJs.text(), /postMessage/);

  const traversal = await fetch(`${baseUrl}/..%2Fpackage.json`);
  assert.equal(traversal.status, 403);
  assert.equal((await traversal.json()).error, 'Forbidden');

  const htmlRes = await fetch(`${baseUrl}/`);
  assert.equal(htmlRes.status, 200);
  assert.match(await htmlRes.text(), /DocumentFragment/);

  const notFound = await fetch(`${baseUrl}/tidak-ada.js`);
  assert.equal(notFound.status, 404);
  assert.match((await notFound.json()).error, /tidak ditemukan/i);
});

test('dispatchDelegatedEvent menghentikan delegasi leluhur bila stopPropagation dipicu pada target', () => {
  const pathNodes = [
    { id: 'ul-list', dataset: {} },
    { id: 'btn-delete', dataset: { action: 'delete-row' } },
    { id: 'icon-span', dataset: {} },
  ];
  const stoppedAtTarget = dispatchDelegatedEvent({
    pathFromRoot: pathNodes,
    bubbleListeners: { 'btn-delete': true, 'ul-list': true },
    stopPropagationOn: 'target:icon-span',
  });
  assert.equal(stoppedAtTarget.propagationStopped, true);
  assert.equal(stoppedAtTarget.matchedDelegatedNode, null);
});

test('batchDomOperations mengembalikan array kosong atau read murni dengan 0 layout thrashing', () => {
  assert.deepEqual(detectLayoutThrashing([]), {
    hasThrashing: false,
    thrashingCount: 0,
    thrashingPoints: [],
  });
  const readsOnly = batchDomOperations([{ type: 'read', prop: 'scrollHeight' }]);
  assert.equal(detectLayoutThrashing(readsOnly).hasThrashing, false);
});

test('dispatchDelegatedEvent menghentikan propagasi sejak fase capture bila dihentikan leluhur', () => {
  const pathNodes = [
    { id: 'doc', dataset: {} },
    { id: 'panel', dataset: {} },
    { id: 'btn', dataset: { action: 'save' } },
  ];
  const res = dispatchDelegatedEvent({
    pathFromRoot: pathNodes,
    captureListeners: { doc: true, panel: true },
    bubbleListeners: { panel: true, doc: true },
    stopPropagationOn: 'capture:doc',
  });
  assert.equal(res.propagationStopped, true);
  assert.deepEqual(res.trace, ['capture:doc']);
});

test('createSafeStorageStore mengisolasi key per namespace dan menolak jwt maupun secret', () => {
  const mem = createMemoryStorage();
  const s1 = createSafeStorageStore(mem, { namespace: 'tokoA' });
  const s2 = createSafeStorageStore(mem, { namespace: 'tokoB' });
  s1.set('filter', { sort: 'termurah' });
  assert.equal(s2.get('filter'), null);
  assert.throws(() => s1.set('refresh_jwt', 'x'), /Ditolak/);
  assert.throws(() => s1.set('api_secret', 'y'), /Ditolak/);
});
