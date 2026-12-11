// File: test/stale-closure-fix.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBatchableCounter } from '../src/stale-closure-fix.mjs';

test('captured snapshot menimpa menjadi 1 saat dipanggil 3 kali beruntun', () => {
  const broken = createBatchableCounter(0);
  const { tripleIncrement } = broken.renderBrokenActions();
  tripleIncrement();
  assert.equal(broken.getState(), 1);
});

test('functional updater prev => prev + 1 menaikkan state menjadi 3 secara akurat', () => {
  const fixed = createBatchableCounter(0);
  const { tripleIncrement } = fixed.renderFixedActions();
  tripleIncrement();
  assert.equal(fixed.getState(), 3);
});
