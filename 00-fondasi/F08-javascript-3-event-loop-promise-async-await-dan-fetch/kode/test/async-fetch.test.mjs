// File: test/async-fetch.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLatestSearchController,
  fetchJson,
  fetchWithRetry,
  HttpError,
} from '../src/http-client.mjs';
import { traceExecutionOrder } from '../src/event-loop-order.mjs';
import { createMockApiServer } from '../src/mock-api.mjs';
import {
  fetchFirstAvailableMirror,
  loadDashboardWidgets,
  raceWithCleanTimeout,
} from '../src/promise-combinators.mjs';

async function startTestServer(t) {
  const server = createMockApiServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const { port } = server.address();
  return `http://127.0.0.1:${port}`;
}

test('traceExecutionOrder mengeksekusi sync, menguras seluruh microtask termasuk nested, lalu macrotask', async () => {
  const order = await traceExecutionOrder();
  assert.deepEqual(order, [
    '1:sync-start',
    '2:sync-end',
    '3:queueMicrotask',
    '4:promise-then-1',
    '5:promise-then-nested',
    '6:macrotask-setTimeout-0',
  ]);
});

test('loadDashboardWidgets memakai Promise.allSettled agar kegagalan 1 widget tidak menjatuhkan widget lain', async () => {
  const res = await loadDashboardWidgets({
    saldo: async () => 500000,
    promo: async () => {
      throw new Error('Promo offline');
    },
    profil: async () => ({ nama: 'Dewi' }),
  });

  assert.equal(res.succeeded.saldo, 500000);
  assert.deepEqual(res.succeeded.profil, { nama: 'Dewi' });
  assert.equal(res.failed.promo, 'Promo offline');
});

test('fetchFirstAvailableMirror memilih respons sukses tercepat via Promise.any', async () => {
  const winner = await fetchFirstAvailableMirror(['m1', 'm2', 'm3'], async (m) => {
    if (m === 'm1') throw new Error('down');
    return `ok-${m}`;
  });
  assert.match(winner, /^ok-m[23]$/);
});

test('raceWithCleanTimeout melempar TimeoutError saat lambat dan sukses tepat waktu saat cepat', async () => {
  const fast = await raceWithCleanTimeout(Promise.resolve('done'), 100);
  assert.equal(fast, 'done');

  await assert.rejects(
    () => raceWithCleanTimeout(new Promise((r) => setTimeout(() => r('late'), 80)), 15),
    (err) => err.name === 'TimeoutError',
  );
});

test('fetchJson tidak diam-diam meloloskan status 404/500 melainkan melempar HttpError', async (t) => {
  const baseUrl = await startTestServer(t);
  await assert.rejects(
    () => fetchJson(`${baseUrl}/api/status/404`),
    (err) => err instanceof HttpError && err.status === 404 && err.payload?.statusCode === 404,
  );
  await assert.rejects(
    () => fetchJson(`${baseUrl}/api/status/500`),
    (err) => err instanceof HttpError && err.status === 500,
  );
});

test('fetchWithRetry mencoba ulang 503 sementara dan langsung berhenti pada error klien 400', async (t) => {
  const baseUrl = await startTestServer(t);
  const ok = await fetchWithRetry(`${baseUrl}/api/flaky?key=retry1&failTimes=2`, {
    maxAttempts: 4,
    baseDelayMs: 5,
  });
  assert.equal(ok.recovered, true);
  assert.equal(ok.attempt, 3);

  let attemptsFor400 = 0;
  await assert.rejects(
    () =>
      fetchWithRetry(`${baseUrl}/api/status/400`, {
        maxAttempts: 3,
        baseDelayMs: 5,
        fetchImpl: async (u, init) => {
          attemptsFor400 += 1;
          return fetch(u, init);
        },
      }),
    (err) => err instanceof HttpError && err.status === 400,
  );
  assert.equal(attemptsFor400, 1);
});

test('fetchWithRetry membatalkan retry maupun jeda backoff seketika saat AbortSignal dibatalkan', async (t) => {
  const baseUrl = await startTestServer(t);
  const ac = new AbortController();
  ac.abort(new DOMException('Batal pengguna', 'AbortError'));

  await assert.rejects(
    () => fetchWithRetry(`${baseUrl}/api/flaky?key=abort1&failTimes=5`, { signal: ac.signal }),
    (err) => err.name === 'AbortError',
  );

  const midSleepAc = new AbortController();
  setTimeout(() => midSleepAc.abort(new DOMException('Batal saat backoff', 'AbortError')), 15);
  const start = Date.now();
  await assert.rejects(
    () =>
      fetchWithRetry(`${baseUrl}/api/flaky?key=abort2&failTimes=5`, {
        maxAttempts: 3,
        baseDelayMs: 500,
        signal: midSleepAc.signal,
      }),
    (err) => err.name === 'AbortError',
  );
  assert.ok(Date.now() - start < 250);
  await assert.rejects(() => fetchWithRetry(`${baseUrl}/health`, { maxAttempts: 0 }), RangeError);
});

test('fetchJson membatalkan request lambat secara otomatis via timeoutMs', async (t) => {
  const baseUrl = await startTestServer(t);
  await assert.rejects(
    () => fetchJson(`${baseUrl}/api/search?q=kopi&delay=200`, { timeoutMs: 25 }),
    (err) => err.name === 'TimeoutError' || err.name === 'AbortError',
  );
});

test('createLatestSearchController membatalkan request lama agar hasil lambat tidak menimpa query baru', async (t) => {
  const baseUrl = await startTestServer(t);
  const searchCtrl = createLatestSearchController();

  const slowOldPromise = searchCtrl.search(`${baseUrl}/api/search?q=lama&delay=150`);
  const fastNewPromise = searchCtrl.search(`${baseUrl}/api/search?q=baru&delay=10`);

  const [oldResult, newResult] = await Promise.all([slowOldPromise, fastNewPromise]);
  assert.deepEqual(oldResult, { aborted: true, data: null });
  assert.equal(newResult.aborted, false);
  assert.equal(newResult.data.query, 'baru');
});

test('mock-api /health dan validasi parameter buruk berjalan akurat', async (t) => {
  const baseUrl = await startTestServer(t);
  const health = await fetchJson(`${baseUrl}/health`);
  assert.equal(health.module, 'F08');

  await assert.rejects(
    () => fetchJson(`${baseUrl}/api/search?delay=invalid`),
    (err) => err instanceof HttpError && err.status === 400,
  );
});

test('Promise.all dalam skenario wajib penuh menolak bila satu tugas gagal', async () => {
  await assert.rejects(
    () => Promise.all([Promise.resolve(1), Promise.reject(new Error('wajib gagal'))]),
    /wajib gagal/,
  );
});
