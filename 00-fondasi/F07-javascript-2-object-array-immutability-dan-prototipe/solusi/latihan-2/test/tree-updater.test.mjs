// File: test/tree-updater.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  demonstrateShallowCopyVsStructuredClone,
  updateDepartmentBudget,
} from '../src/tree-updater.mjs';

test('updateDepartmentBudget mempertahankan referensi cabang yang tidak berubah via structural sharing', () => {
  const prev = {
    company: 'FinCore',
    settings: { currency: 'IDR' },
    departments: [
      { id: 'eng', budgetIdr: 50000000 },
      { id: 'ops', budgetIdr: 30000000 },
    ],
  };

  const next = updateDepartmentBudget(prev, 'eng', 75000000);
  assert.equal(Object.is(next, prev), false);
  assert.equal(next.departments[0].budgetIdr, 75000000);
  assert.equal(prev.departments[0].budgetIdr, 50000000);
  assert.equal(Object.is(next.settings, prev.settings), true);
  assert.equal(Object.is(next.departments[1], prev.departments[1]), true);
});

test('demonstrateShallowCopyVsStructuredClone membuktikan structuredClone memutus semua referensi bersarang', () => {
  const res = demonstrateShallowCopyVsStructuredClone({ settings: { theme: 'dark' } });
  assert.equal(res.shallowSharesNested, true);
  assert.equal(res.deepSharesNested, false);
});
