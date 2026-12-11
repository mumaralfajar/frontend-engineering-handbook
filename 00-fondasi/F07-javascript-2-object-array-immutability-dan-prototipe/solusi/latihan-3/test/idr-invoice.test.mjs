// File: test/idr-invoice.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeIdrInvoice } from '../src/idr-invoice.mjs';

test('computeIdrInvoice menghitung diskon, PPN 11%, dan memformat Rupiah + WIB akurat', () => {
  const res = computeIdrInvoice(
    [
      { sku: 'KOPI', unitPriceIdr: 50000, qty: 2 },
      { sku: 'TEH', unitPriceIdr: 20000, qty: 1 },
    ],
    { discountIdr: 20000, vatBps: 1100, issuedAtIso: '2026-12-11T08:30:00Z' },
  );

  assert.equal(res.subtotalIdr, 120000);
  assert.equal(res.discountIdr, 20000);
  assert.equal(res.vatIdr, 11000);
  assert.equal(res.grandTotalIdr, 111000);
  assert.match(res.formattedTotal, /^Rp\s*111\.000$/);
  assert.match(res.formattedWib, /15[.:]30/);
});

test('computeIdrInvoice menolak harga pecahan float, harga negatif, atau parameter pajak invalid', () => {
  assert.throws(
    () => computeIdrInvoice([{ sku: 'X', unitPriceIdr: 100.5, qty: 1 }]),
    RangeError,
  );
  assert.throws(
    () => computeIdrInvoice([{ sku: 'X', unitPriceIdr: -5000, qty: 1 }]),
    RangeError,
  );
  assert.throws(
    () => computeIdrInvoice([{ sku: 'X', unitPriceIdr: 5000, qty: 1 }], { discountIdr: -1 }),
    RangeError,
  );
});
