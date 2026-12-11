// File: test/catalog-pipeline.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { processCatalog } from '../src/catalog-pipeline.mjs';

test('processCatalog tidak memutasi array asal dan mengelompokkan kategori secara akurat', () => {
  const origin = [
    { sku: 'A1', category: 'minuman', priceIdr: 45000, stock: 3 },
    { sku: 'B1', category: 'sandang', priceIdr: 120000, stock: 0 },
    { sku: 'toString', category: 'minuman', priceIdr: 20000, stock: 8 },
  ];
  const snapshotFirst = origin[0].sku;
  const out = processCatalog(origin);

  assert.equal(origin[0].sku, snapshotFirst);
  assert.equal(out.sorted.length, 2);
  assert.equal(out.sorted[0].sku, 'toString');
  assert.equal(out.byCategory.minuman.length, 2);
  assert.equal(out.index.get('toString').priceIdr, 20000);
});

test('processCatalog mengembalikan hasil kosong bila semua stok habis', () => {
  const out = processCatalog([{ sku: 'X', category: 'umum', priceIdr: 1000, stock: 0 }]);
  assert.equal(out.sorted.length, 0);
  assert.equal(out.index.size, 0);
});
