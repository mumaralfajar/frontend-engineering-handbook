// File: test/safe-storage.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createVersionedStorage } from '../src/safe-storage.mjs';

function makeMockBackend(quotaFull = false) {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => {
      if (quotaFull) {
        const e = new Error('full');
        e.name = 'QuotaExceededError';
        throw e;
      }
      m.set(k, v);
    },
    removeItem: (k) => m.delete(k),
  };
}

test('createVersionedStorage menerapkan TTL, pemulihan corrupt JSON, dan penolakan token', () => {
  let now = 1000;
  const backend = makeMockBackend();
  const s = createVersionedStorage(backend, { prefix: 'ar', version: 1, nowFn: () => now });

  assert.equal(s.save('filter', { dokter: 'Umum' }, { ttlMs: 500 }).saved, true);
  assert.deepEqual(s.load('filter'), { dokter: 'Umum' });

  now = 1600;
  assert.equal(s.load('filter', 'expired'), 'expired');

  backend.setItem('ar:bad', '{broken');
  assert.equal(s.load('bad', 'pulih'), 'pulih');

  assert.throws(() => s.save('id_token', 'secret'), /Dilarang menyimpan kunci sensitif/);
});

test('createVersionedStorage melaporkan QuotaExceededError secara aman tanpa crash', () => {
  const s = createVersionedStorage(makeMockBackend(true));
  assert.deepEqual(s.save('draft', { a: 1 }), { saved: false, error: 'QuotaExceededError' });
});
