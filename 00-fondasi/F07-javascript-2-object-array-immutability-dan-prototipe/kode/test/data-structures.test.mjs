// File: test/data-structures.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProductIndex,
  compareEqualityEdgeCases,
  groupOrdersByStatus,
  sortProductsSafely,
  updateCartItemImmutable,
} from '../src/immutability-lab.mjs';
import { demonstrateFloatTrap, formatDateWib, Money } from '../src/money-intl.mjs';
import { createObjectMetadataCache, getPrototypeChain } from '../src/prototype-weakmap.mjs';

test('updateCartItemImmutable menjaga structural sharing node yang tidak berubah', () => {
  const prev = {
    meta: { store: 'FinCore' },
    items: [
      { id: 'a', qty: 1 },
      { id: 'b', qty: 2 },
    ],
  };

  const next = updateCartItemImmutable(prev, 'a', 4);
  assert.equal(Object.is(next, prev), false);
  assert.equal(Object.is(next.items[0], prev.items[0]), false);
  assert.equal(next.items[0].qty, 4);
  assert.equal(prev.items[0].qty, 1);
  // Referensi cabang tak berubah wajib tetap identik (structural sharing)
  assert.equal(Object.is(next.meta, prev.meta), true);
  assert.equal(Object.is(next.items[1], prev.items[1]), true);
});

test('updateCartItemImmutable mengembalikan referensi asal bila itemId tidak ditemukan (no-op)', () => {
  const prev = { items: [{ id: 'a', qty: 1 }] };
  assert.equal(Object.is(updateCartItemImmutable(prev, 'z', 2), prev), true);
});

test('sortProductsSafely menggunakan toSorted tanpa memutasi array asal', () => {
  const raw = [
    { name: 'Teh Tubruk', priceIdr: 25000 },
    { name: 'Kopi Gayo', priceIdr: 85000 },
  ];
  const sorted = sortProductsSafely(raw, 'priceDesc');
  assert.equal(sorted[0].name, 'Kopi Gayo');
  assert.equal(raw[0].name, 'Teh Tubruk');
});

test('groupOrdersByStatus dan buildProductIndex mengelompokkan data dan mencegah bentrok properti objek', () => {
  const grouped = groupOrdersByStatus([
    { id: '1', status: 'PAID' },
    { id: '2', status: 'PENDING' },
    { id: '3', status: 'PAID' },
  ]);
  assert.equal(grouped.PAID.length, 2);
  assert.equal(grouped.PENDING.length, 1);

  const { bySku, uniqueTags } = buildProductIndex([
    { sku: 'toString', priceIdr: 1000, tags: ['promo', 'baru'] },
    { sku: 'SKU-2', priceIdr: 2000, tags: ['baru'] },
  ]);
  assert.equal(bySku.get('toString').priceIdr, 1000);
  assert.deepEqual(uniqueTags, ['promo', 'baru']);
});

test('compareEqualityEdgeCases memperlihatkan Object.is vs === pada NaN dan -0/+0', () => {
  const eq = compareEqualityEdgeCases();
  assert.equal(eq.tripleEqNaN, false);
  assert.equal(eq.objectIsNaN, true);
  assert.equal(eq.tripleEqSignedZero, true);
  assert.equal(eq.objectIsSignedZero, false);
});

test('Money menghindari jebakan float dan menghitung PPN 11% dalam integer minor', () => {
  const trap = demonstrateFloatTrap();
  assert.equal(trap.isExactThreeTenths, false);
  assert.equal(trap.integerCentsSum, 30);

  const subtotal = new Money(100000);
  const ppn = subtotal.multiplyBps(1100);
  const total = subtotal.add(ppn);
  assert.equal(ppn.minor, 11000);
  assert.equal(total.minor, 111000);
  assert.match(total.formatIdr(), /^Rp\s*111\.000$/);
});

test('Money menolak input float atau penjumlahan mata uang berbeda', () => {
  assert.throws(() => new Money(10.5), RangeError);
  const idr = new Money(1000, 'IDR');
  const usd = new Money(100, 'USD');
  assert.throws(() => idr.add(usd), TypeError);
});

test('formatDateWib mengonversi UTC ke zona waktu Asia/Jakarta dan menolak tanggal invalid', () => {
  const text = formatDateWib('2026-12-11T03:00:00Z');
  assert.match(text, /10[.:]00/);
  assert.throws(() => formatDateWib('bukan-tanggal'), RangeError);
});

test('getPrototypeChain menelusuri rantai pewarisan class dan Object.prototype', () => {
  class AkunDasar {}
  class AkunBisnis extends AkunDasar {}
  const inst = new AkunBisnis();
  assert.deepEqual(getPrototypeChain(inst), ['AkunBisnis', 'AkunDasar', 'Object']);
  assert.deepEqual(getPrototypeChain(Object.create(null)), []);
  assert.deepEqual(getPrototypeChain(42), []);
});

test('createObjectMetadataCache men-cache komputasi objek via WeakMap dan menolak primitif', () => {
  let runs = 0;
  const cache = createObjectMetadataCache((obj) => {
    runs += 1;
    return Object.keys(obj).length;
  });
  const target = { a: 1, b: 2 };
  assert.deepEqual(cache.getOrCompute(target), { value: 2, fromCache: false });
  assert.deepEqual(cache.getOrCompute(target), { value: 2, fromCache: true });
  assert.equal(runs, 1);
  assert.throws(() => cache.getOrCompute('primitif'), TypeError);
});

test('Money.equals membandingkan nilai dan mata uang secara bernilai sama', () => {
  const a = new Money(50000, 'IDR');
  const b = new Money(50000, 'IDR');
  const c = new Money(60000, 'IDR');
  assert.equal(a.equals(b), true);
  assert.equal(a.equals(c), false);
});
