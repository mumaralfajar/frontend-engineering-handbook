// File: test/resilient-fetch.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiHttpError, resilientFetchJson } from '../src/resilient-fetch.mjs';

test('resilientFetchJson mengulang 503 dan 429 sampai sukses lalu langsung gagal pada 404 HTML/JSON', async () => {
  let tries503 = 0;
  const ok = await resilientFetchJson('https://api.test/items', {
    maxAttempts: 3,
    baseDelayMs: 2,
    fetchImpl: async () => {
      tries503 += 1;
      if (tries503 < 3) {
        return new Response(JSON.stringify({ error: 'busy' }), { status: 503 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });
  assert.deepEqual(ok, { ok: true });
  assert.equal(tries503, 3);

  let tries429 = 0;
  const okAfter429 = await resilientFetchJson('https://api.test/rate', {
    maxAttempts: 2,
    baseDelayMs: 2,
    fetchImpl: async () => {
      tries429 += 1;
      if (tries429 === 1) {
        return new Response('Too Many Requests', { status: 429 });
      }
      return new Response(JSON.stringify({ ok: 429 }), { status: 200 });
    },
  });
  assert.deepEqual(okAfter429, { ok: 429 });
  assert.equal(tries429, 2);

  let tries404Html = 0;
  await assert.rejects(
    () =>
      resilientFetchJson('https://api.test/missing', {
        maxAttempts: 3,
        fetchImpl: async () => {
          tries404Html += 1;
          return new Response('<html><body>404 Not Found</body></html>', {
            status: 404,
            headers: { 'Content-Type': 'text/html' },
          });
        },
      }),
    (err) => err instanceof ApiHttpError && err.status === 404,
  );
  assert.equal(tries404Html, 1);
});

test('resilientFetchJson berhenti segera pada AbortError tanpa retry', async () => {
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(
    () =>
      resilientFetchJson('https://api.test/abort', {
        maxAttempts: 3,
        signal: controller.signal,
        fetchImpl: async () => {
          calls += 1;
          controller.abort(new DOMException('Stop', 'AbortError'));
          throw new DOMException('Aborted', 'AbortError');
        },
      }),
    (err) => err.name === 'AbortError',
  );
  assert.equal(calls, 1);
});
