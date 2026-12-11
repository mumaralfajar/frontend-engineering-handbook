// File: test/dto-mapper.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchProductRecord,
  mergeProductPatch,
  toPublicProductCard,
} from '../src/dto-mapper.ts';

test('toPublicProductCard tidak membocorkan field sensitif internalCostIdr dan mergePatch tetap immutable', async () => {
  const product = await fetchProductRecord('PRD-1');
  const card = toPublicProductCard(product);

  assert.equal(Object.hasOwn(card, 'internalCostIdr'), false);
  assert.deepEqual(card, {
    id: 'PRD-1',
    sku: 'KOP-001',
    name: 'Kopi Flores Bajawa',
    priceIdr: 95_000,
  });

  const updated = mergeProductPatch(product, { priceIdr: 105_000 });
  assert.equal(updated.priceIdr, 105_000);
  assert.equal(product.priceIdr, 95_000);
  assert.throws(() => mergeProductPatch(product, { priceIdr: -500 }), RangeError);
  assert.throws(() => mergeProductPatch(product, { stock: 1.5 }), RangeError);
});
