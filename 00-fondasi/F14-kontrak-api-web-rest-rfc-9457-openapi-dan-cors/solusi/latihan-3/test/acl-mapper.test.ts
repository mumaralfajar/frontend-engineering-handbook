// File: test/acl-mapper.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { mapInvoiceFromUnknownDto } from '../src/acl-mapper.ts';

test('mapInvoiceFromUnknownDto memetakan wire snake_case dan mengonversi UTC ke WIB/WITA/WIT', () => {
  const wireDto = {
    invoice_id: 'INV-2026-01',
    merchant_name: '  Kopi Nusa  ',
    amount_idr: 450_000,
    issued_at_utc: '2026-06-10T01:00:00Z',
  };

  const wib = mapInvoiceFromUnknownDto(wireDto, 'Asia/Jakarta');
  const wita = mapInvoiceFromUnknownDto(wireDto, 'Asia/Makassar');
  const wit = mapInvoiceFromUnknownDto(wireDto, 'Asia/Jayapura');

  assert.equal(wib.merchantName, 'Kopi Nusa');
  assert.match(wib.amountText, /450\.000/);
  assert.match(wib.issuedAtLocal, /WIB$/);
  assert.match(wita.issuedAtLocal, /WITA$/);
  assert.match(wit.issuedAtLocal, /WIT$/);
  assert.notEqual(wib.issuedAtLocal, wit.issuedAtLocal);

  assert.throws(
    () => mapInvoiceFromUnknownDto({ ...wireDto, amount_idr: 99.5 }),
    RangeError,
  );
  assert.throws(() => mapInvoiceFromUnknownDto(null), TypeError);
});
