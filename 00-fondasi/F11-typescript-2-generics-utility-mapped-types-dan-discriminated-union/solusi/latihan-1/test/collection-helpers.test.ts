// File: test/collection-helpers.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { groupByKey, sortByNumericKey } from '../src/collection-helpers.ts';

test('groupByKey mengelompokkan item dan sortByNumericKey mengurutkan tanpa mutasi', () => {
  const orders = [
    { id: 'O1', channel: 'qris', totalIdr: 120_000 },
    { id: 'O2', channel: 'va', totalIdr: 45_000 },
    { id: 'O3', channel: 'qris', totalIdr: 80_000 },
  ] as const;

  const grouped = groupByKey(orders, 'channel');
  assert.equal(grouped.get('qris')?.length, 2);
  assert.equal(grouped.get('va')?.[0]?.id, 'O2');

  const sortedDesc = sortByNumericKey(orders, 'totalIdr', 'desc');
  assert.deepEqual(
    sortedDesc.map((o) => o.id),
    ['O1', 'O3', 'O2'],
  );
  assert.equal(orders[0].id, 'O1');
});
