// File: test/idempotency-cors.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSafeCorsHeaders, createIdempotencyStore } from '../src/idempotency-cors.ts';

test('createIdempotencyStore memutar ulang hasil untuk payload identik dan menolak 409 saat payload berubah', () => {
  const store = createIdempotencyStore();
  let calls = 0;

  const r1 = store.execute('idem-1', '{"amount":50000}', () => {
    calls += 1;
    return '{"orderId":"ORD-1"}';
  });
  const r2 = store.execute('idem-1', '{"amount":50000}', () => {
    calls += 1;
    return '{"orderId":"ORD-2"}';
  });
  const r3 = store.execute('idem-1', '{"amount":99000}', () => {
    calls += 1;
    return '{"orderId":"ORD-3"}';
  });

  assert.equal(r1.kind, 'executed');
  assert.equal(r2.kind, 'replayed');
  assert.equal(r2.status, 201);
  if (r2.kind === 'replayed') assert.equal(r2.body, '{"orderId":"ORD-1"}');
  assert.equal(calls, 1);
  assert.equal(r3.kind, 'conflict');
  assert.equal(r3.status, 409);
});

test('buildSafeCorsHeaders mewajibkan Vary: Origin, memfilter allowlist, dan melarang * + credentials', () => {
  const ok = buildSafeCorsHeaders({
    requestOrigin: 'https://fincore.test',
    allowedOrigins: ['https://fincore.test'],
    allowCredentials: true,
  });
  assert.equal(ok.Vary, 'Origin');
  assert.equal(ok['Access-Control-Allow-Origin'], 'https://fincore.test');
  assert.equal(ok['Access-Control-Allow-Credentials'], 'true');

  const rejected = buildSafeCorsHeaders({
    requestOrigin: 'https://evil.test',
    allowedOrigins: ['https://fincore.test'],
    allowCredentials: true,
  });
  assert.equal(rejected.Vary, 'Origin');
  assert.equal(Object.hasOwn(rejected, 'Access-Control-Allow-Origin'), false);

  assert.throws(
    () =>
      buildSafeCorsHeaders({
        requestOrigin: 'https://fincore.test',
        allowedOrigins: ['*'],
        allowCredentials: true,
      }),
    /CORS ilegal/,
  );
});
