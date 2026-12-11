// File: test/safe-access.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFilterPatch, getFirstSafe, pickByKey } from '../src/safe-access.ts';

test('getFirstSafe dan pickByKey menangani indeks kosong dan key prototipe dengan aman', () => {
  assert.equal(getFirstSafe([], 'kosong'), 'kosong');
  assert.equal(getFirstSafe(['kopi', 'teh'], 'kosong'), 'kopi');

  const prices = { kopi: 25_000 };
  assert.equal(pickByKey(prices, 'kopi'), 25_000);
  assert.equal(pickByKey(prices, 'toString'), undefined);
});

test('buildFilterPatch hanya mengisi properti opsional ketika nilainya benar-benar ada', () => {
  const onlyQuery = buildFilterPatch('  matcha  ');
  assert.deepEqual(onlyQuery, { query: 'matcha' });
  assert.equal(Object.hasOwn(onlyQuery, 'category'), false);

  const empty = buildFilterPatch(undefined, '   ');
  assert.deepEqual(empty, {});
});
