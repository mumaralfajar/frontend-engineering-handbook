// File: test/run-report.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeReportInWorker } from '../src/run-report.mjs';

test('computeReportInWorker menghitung statistik angka di thread terpisah', async () => {
  const res = await computeReportInWorker([10, 50, 25, 100]);
  assert.deepEqual(res, { count: 4, sum: 185, max: 100 });
});

test('computeReportInWorker menghentikan paksa worker saat melewati timeoutMs', async () => {
  await assert.rejects(
    () => computeReportInWorker([1, 2, 3], { timeoutMs: 30, simulateHangMs: 500 }),
    (err) => err.name === 'TimeoutError',
  );
});
