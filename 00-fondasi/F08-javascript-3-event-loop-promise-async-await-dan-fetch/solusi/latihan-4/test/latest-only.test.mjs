// File: test/latest-only.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLatestRequestRunner } from '../src/latest-only.mjs';

test('createLatestRequestRunner membatalkan query lambat pertama saat query kedua dikirim', async () => {
  const runner = createLatestRequestRunner((query, signal) => {
    const delayMs = query === 'lambat' ? 80 : 10;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(`hasil-${query}`), delayMs);
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        },
        { once: true },
      );
    });
  });

  const p1 = runner('lambat');
  const p2 = runner('cepat');

  const [r1, r2] = await Promise.all([p1, p2]);
  assert.deepEqual(r1, { canceled: true, value: null });
  assert.deepEqual(r2, { canceled: false, value: 'hasil-cepat' });
});
