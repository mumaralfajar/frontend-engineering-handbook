// File: test/loop-lab.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { runEventLoopLab } from '../src/loop-lab.mjs';

test('runEventLoopLab menjalankan semua sync, lalu seluruh microtask termasuk nested, baru macrotask', async () => {
  const events = await runEventLoopLab();
  assert.deepEqual(events, [
    'sync:A',
    'sync:B',
    'micro:promise-1',
    'micro:queueMicrotask-2',
    'micro:nested-from-promise',
    'macro:setTimeout-1',
  ]);
});
