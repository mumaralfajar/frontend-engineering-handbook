// File: test/cycle-detector.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { findImportCycles } from '../src/cycle-detector.mjs';

test('findImportCycles mendeteksi siklus 3 modul dan meloloskan DAG asiklik', () => {
  const acyclic = findImportCycles({
    'app.mjs': ['store.mjs', 'utils.mjs'],
    'store.mjs': ['utils.mjs'],
    'utils.mjs': [],
  });
  assert.equal(acyclic.hasCycles, false);

  const cyclic = findImportCycles({
    'main.mjs': ['a.mjs'],
    'a.mjs': ['b.mjs'],
    'b.mjs': ['c.mjs'],
    'c.mjs': ['a.mjs'],
  });
  assert.equal(cyclic.hasCycles, true);
  assert.deepEqual(cyclic.cycles[0], ['a.mjs', 'b.mjs', 'c.mjs', 'a.mjs']);
});
