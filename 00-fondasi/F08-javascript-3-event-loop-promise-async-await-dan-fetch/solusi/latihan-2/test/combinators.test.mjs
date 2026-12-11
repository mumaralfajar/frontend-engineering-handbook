// File: test/combinators.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateWidgets, pickFastestSuccess } from '../src/combinators.mjs';

test('aggregateWidgets mempertahankan hasil widget sehat walau satu widget melempar error', async () => {
  const res = await aggregateWidgets({
    kpi: async () => ({ active: 42 }),
    chart: async () => {
      throw new Error('Chart service 503');
    },
  });
  assert.deepEqual(res.data.kpi, { active: 42 });
  assert.equal(res.errors.chart, 'Chart service 503');
});

test('pickFastestSuccess memilih mirror sukses tercepat dan melempar AggregateError bila semua gagal', async () => {
  const fast = await pickFastestSuccess([
    Promise.reject(new Error('mirror-a down')),
    Promise.resolve('mirror-b ok'),
  ]);
  assert.equal(fast, 'mirror-b ok');

  await assert.rejects(
    () => pickFastestSuccess([Promise.reject(new Error('e1')), Promise.reject(new Error('e2'))]),
    AggregateError,
  );
});
