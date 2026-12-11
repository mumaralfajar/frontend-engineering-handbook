// File: test/js-core.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoizer, createOnce, createRateLimiter } from '../src/closure-patterns.mjs';
import { detectCircularDependencies } from '../src/esm-graph.mjs';
import {
  createCounterFactory,
  createStaleVsFreshHandler,
  demonstrateLexicalThis,
  demonstratePrimitiveVsReference,
  demonstrateTdz,
} from '../src/scope-and-this.mjs';

test('demonstrateTdz menangkap ReferenceError nyata saat mengakses let di dalam TDZ', () => {
  const res = demonstrateTdz();
  assert.equal(res.caughtReferenceError, true);
  assert.equal(res.errorName, 'ReferenceError');
});

test('demonstratePrimitiveVsReference menunjukkan penyalinan nilai vs mutasi objek bersama', () => {
  const res = demonstratePrimitiveVsReference();
  assert.equal(res.saldoPrimitive, 50000);
  assert.equal(res.salinanPrimitive, 60000);
  assert.equal(res.profilPoinBerubah, 25);
});

test('createCounterFactory mengisolasi variabel count privat per instansi closure', () => {
  const c1 = createCounterFactory(0);
  const c2 = createCounterFactory(100);
  c1.increment(3);
  c2.decrement(25);
  assert.equal(c1.value(), 3);
  assert.equal(c2.value(), 75);
});

test('demonstrateLexicalThis gagal ketika method dilepas dan sukses dengan bind / arrow wrapper', () => {
  const res = demonstrateLexicalThis();
  assert.match(res.detachedError, /Konteks `this` hilang/);
  assert.equal(res.boundResult, 'ORD-101');
  assert.equal(res.arrowResult, 'ORD-101');
});

test('createStaleVsFreshHandler membuktikan bug stale closure tetap macet di 1 sedangkan fresh naik menjadi 3', () => {
  const stale = createStaleVsFreshHandler(0);
  stale.clickStale();
  stale.clickStale();
  stale.clickStale();
  assert.equal(stale.getCount(), 1);

  const fresh = createStaleVsFreshHandler(0);
  fresh.clickFresh();
  fresh.clickFresh();
  fresh.clickFresh();
  assert.equal(fresh.getCount(), 3);
});

test('createRateLimiter menggunakan closure timestamps dan reset setelah windowMs lewat', () => {
  let fakeNow = 1000;
  const allow = createRateLimiter({ maxCalls: 2, windowMs: 500, nowFn: () => fakeNow });

  assert.equal(allow().allowed, true);
  assert.equal(allow().allowed, true);
  const blocked = allow();
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterMs, 500);

  fakeNow = 1600;
  assert.equal(allow().allowed, true);
});

test('createMemoizer menyimpan cache hits dan mengeluarkan entri LRU saat kapasitas penuh', () => {
  const double = createMemoizer((x) => x * 2, { maxEntries: 2 });
  assert.equal(double(5), 10);
  assert.equal(double(6), 12);
  // Akses ulang 5 agar 6 menjadi least-recently-used sebelum 7 masuk.
  assert.equal(double(5), 10);
  assert.equal(double(7), 14);
  assert.equal(double(5), 10);
  assert.deepEqual(double.stats(), { hits: 2, misses: 3, size: 2 });
  assert.throws(() => createMemoizer((x) => x, { maxEntries: 0 }), RangeError);
});

test('createOnce menjalankan callback tepat sekali walaupun hasil kembalian undefined', () => {
  let calls = 0;
  const initOnce = createOnce(() => {
    calls += 1;
    return undefined;
  });
  assert.equal(initOnce(), undefined);
  assert.equal(initOnce(), undefined);
  assert.equal(calls, 1);
});

test('detectCircularDependencies menemukan siklus pada grafik impor modul ESM', () => {
  const clean = detectCircularDependencies({
    'main.mjs': ['ui.mjs', 'api.mjs'],
    'ui.mjs': ['format.mjs'],
    'api.mjs': ['format.mjs'],
    'format.mjs': [],
  });
  assert.equal(clean.hasCycle, false);

  const cyclic = detectCircularDependencies({
    'index.mjs': ['a.mjs'],
    'a.mjs': ['b.mjs'],
    'b.mjs': ['a.mjs'],
  });
  assert.equal(cyclic.hasCycle, true);
  assert.deepEqual(cyclic.cycles[0], ['a.mjs', 'b.mjs', 'a.mjs']);
});

test('createRateLimiter menolak konfigurasi angka non-positif', () => {
  assert.throws(() => createRateLimiter({ maxCalls: 0, windowMs: 100 }), RangeError);
  assert.throws(() => createRateLimiter({ maxCalls: 2, windowMs: -1 }), RangeError);
});
