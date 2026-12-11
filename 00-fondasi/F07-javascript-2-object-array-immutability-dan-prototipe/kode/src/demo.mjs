// File: src/demo.mjs
import {
  buildProductIndex,
  compareEqualityEdgeCases,
  groupOrdersByStatus,
  sortProductsSafely,
  updateCartItemImmutable,
} from './immutability-lab.mjs';
import { demonstrateFloatTrap, formatDateWib, Money } from './money-intl.mjs';
import { createObjectMetadataCache, getPrototypeChain } from './prototype-weakmap.mjs';

const cartBefore = {
  meta: { storeId: 'NM-01' },
  items: [
    { id: 'kopi', qty: 1, priceIdr: 85000 },
    { id: 'batik', qty: 2, priceIdr: 240000 },
  ],
};
const cartAfter = updateCartItemImmutable(cartBefore, 'kopi', 3);
console.log('1. Structural sharing (meta referensi tetap sama):', Object.is(cartBefore.meta, cartAfter.meta));
console.log('2. toSorted aman tanpa mutasi:', sortProductsSafely(cartBefore.items, 'priceDesc').map((p) => p.id));
console.log('3. Object.is edge cases:', compareEqualityEdgeCases());
console.log('4. Jebakan float 0.1 + 0.2:', demonstrateFloatTrap());

const subtotal = new Money(100000);
const ppn = subtotal.multiplyBps(1100);
console.log('5. Subtotal + PPN 11%:', subtotal.add(ppn).formatIdr());
console.log('6. Tanggal WIB:', formatDateWib('2026-12-11T03:00:00Z'));

const index = buildProductIndex([{ sku: 'K-1', tags: ['kopi', 'arabika'] }]);
const grouped = groupOrdersByStatus([
  { id: 1, status: 'PAID' },
  { id: 2, status: 'PENDING' },
]);
console.log('7. Map lookup & groupBy:', index.bySku.get('K-1'), Object.keys(grouped));

const metaCache = createObjectMetadataCache((item) => item.id.toUpperCase());
console.log('8. Prototype chain Money & WeakMap:', getPrototypeChain(subtotal), metaCache.getOrCompute(cartBefore.items[0]));
