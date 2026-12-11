// File: test/dom-batcher.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { countForcedLayouts, scheduleReadsBeforeWrites } from '../src/dom-batcher.mjs';

test('scheduleReadsBeforeWrites menurunkan jumlah forced synchronous layout menjadi nol', () => {
  const ops = [
    { type: 'write', name: 'w1' },
    { type: 'read', name: 'r1' },
    { type: 'write', name: 'w2' },
    { type: 'read', name: 'r2' },
  ];
  assert.equal(countForcedLayouts(ops), 2);
  const clean = scheduleReadsBeforeWrites(ops);
  assert.equal(countForcedLayouts(clean), 0);
  assert.deepEqual(
    clean.map((x) => x.name),
    ['r1', 'r2', 'w1', 'w2'],
  );
});
