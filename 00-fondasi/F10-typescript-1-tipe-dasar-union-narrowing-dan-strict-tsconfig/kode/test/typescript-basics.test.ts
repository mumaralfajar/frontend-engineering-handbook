// File: test/typescript-basics.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PAYMENT_CHANNELS,
  computeChannelFeeIdr,
  describeSettlementMode,
  isPaymentChannelId,
} from '../src/config-tokens.ts';
import {
  assertNonEmptyString,
  createNotificationInput,
  formatBoundaryError,
  isWebhookEvent,
  parseWebhookPayload,
  readChannelLabelAt,
  renderNotificationText,
  summarizeWebhookEvent,
} from '../src/narrowing.ts';

test('as const + satisfies menjaga key literal kanal dan menghitung fee IDR bulat', () => {
  assert.equal(PAYMENT_CHANNELS.qris.feeBasisPoints, 70);
  assert.equal(computeChannelFeeIdr('qris', 1_000_000), 7_000);
  assert.equal(isPaymentChannelId('va_bca'), true);
  assert.equal(isPaymentChannelId('crypto'), false);
  assert.match(describeSettlementMode(PAYMENT_CHANNELS.bank_transfer.settlementMode), /kliring/);
});

test('computeChannelFeeIdr menolak nominal float, negatif, atau melebihi batas kanal', () => {
  assert.throws(() => computeChannelFeeIdr('qris', 100.5), RangeError);
  assert.throws(() => computeChannelFeeIdr('qris', -100), RangeError);
  assert.throws(() => computeChannelFeeIdr('qris', 15_000_000), /melampaui batas/);
});

test('parseWebhookPayload melakukan narrowing payload unknown dan memformat summary', () => {
  const paid = parseWebhookPayload(
    JSON.stringify({ type: 'payment.received', orderId: 'ORD-101', amountIdr: 150_000 }),
  );
  assert.equal(paid.type, 'payment.received');
  assert.match(summarizeWebhookEvent(paid), /ORD-101/);

  const refunded = parseWebhookPayload(
    JSON.stringify({ type: 'refund.issued', orderId: 'ORD-102', reason: 'Stok habis' }),
  );
  assert.equal(summarizeWebhookEvent(refunded), 'Refund ORD-102 karena Stok habis');
});

test('isWebhookEvent dan parseWebhookPayload menolak input invalid tanpa bocoran tipe any', () => {
  assert.equal(isWebhookEvent(null), false);
  assert.equal(isWebhookEvent([]), false);
  assert.equal(
    isWebhookEvent({ type: 'payment.received', orderId: 'ORD-1', amountIdr: 99.5 }),
    false,
  );
  assert.throws(() => parseWebhookPayload('{bukan-json'), SyntaxError);
  assert.throws(() => parseWebhookPayload('{"type":"unknown"}'), TypeError);
});

test('assertNonEmptyString berfungsi sebagai assertion function untuk nilai unknown', () => {
  const raw: unknown = '  INV-99  ';
  assertNonEmptyString(raw, 'invoiceId');
  assert.equal(raw.trim(), 'INV-99');

  assert.throws(() => assertNonEmptyString('   ', 'invoiceId'), TypeError);
  assert.throws(() => assertNonEmptyString(42, 'invoiceId'), TypeError);
});

test('formatBoundaryError menangani Error, objek in status, string, dan fallback aman', () => {
  assert.equal(formatBoundaryError(new Error('Timeout jaringan')), 'Timeout jaringan');
  assert.equal(formatBoundaryError({ status: 503, code: 'UPSTREAM_DOWN' }), 'HTTP 503 (UPSTREAM_DOWN)');
  assert.equal(formatBoundaryError({ status: 404 }), 'HTTP 404 (UNKNOWN_STATUS)');
  assert.equal(formatBoundaryError('Koneksi terputus'), 'Koneksi terputus');
  assert.equal(formatBoundaryError(undefined), 'Terjadi error tak dikenal pada batas API.');
});

test('readChannelLabelAt menegakkan penjagaan undefined untuk noUncheckedIndexedAccess', () => {
  assert.equal(readChannelLabelAt(['qris', 'va_bca'], 1), 'VA_BCA');
  assert.throws(() => readChannelLabelAt(['qris'], 5), RangeError);
});

test('createNotificationInput patuh exactOptionalPropertyTypes (tidak menyertakan key undefined)', () => {
  const withoutSub = createNotificationInput('Pembayaran Masuk', '2026-05-01T00:00:00Z');
  assert.equal(Object.hasOwn(withoutSub, 'subtitle'), false);
  assert.equal(renderNotificationText(withoutSub), '[2026-05-01T00:00:00Z] Pembayaran Masuk');

  const withSub = createNotificationInput('Pembayaran Masuk', '2026-05-01T00:00:00Z', 'Lunas');
  assert.equal(withSub.subtitle, 'Lunas');
  assert.equal(renderNotificationText(withSub), '[2026-05-01T00:00:00Z] Pembayaran Masuk — Lunas');
});
