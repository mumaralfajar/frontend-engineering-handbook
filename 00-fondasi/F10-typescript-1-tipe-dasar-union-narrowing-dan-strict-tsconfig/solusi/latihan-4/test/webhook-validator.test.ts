// File: test/webhook-validator.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WebhookValidationError,
  classifyError,
  processChannelWebhook,
} from '../src/webhook-validator.ts';

test('processChannelWebhook memvalidasi signature dan menangani semua kanal', () => {
  const sig = 'sig_v1_valid_token_001';
  assert.equal(
    processChannelWebhook(sig, { channel: 'qris', qrisReference: 'QR-01', amountIdr: 75_000 }),
    'QRIS QR-01 diterima',
  );
  assert.equal(
    processChannelWebhook(sig, { channel: 'va', bankCode: 'BCA', vaNumber: '3901001122' }),
    'VA BCA 3901001122 aktif',
  );
  assert.equal(
    processChannelWebhook(sig, { channel: 'card', last4: '4242', authorized: true }),
    'Kartu ****4242 terotorisasi',
  );
});

test('classifyError membedakan WebhookValidationError via instanceof dari error umum', () => {
  try {
    processChannelWebhook('buruk', { channel: 'qris', qrisReference: 'QR-02', amountIdr: 1000 });
    assert.fail('Seharusnya melempar WebhookValidationError');
  } catch (err) {
    assert.equal(err instanceof WebhookValidationError, true);
    assert.match(classifyError(err), /^INVALID_SIGNATURE:/);
  }

  try {
    processChannelWebhook('sig_v1_         ', {
      channel: 'card',
      last4: '42',
      authorized: true,
    });
    assert.fail('Seharusnya menolak signature berspasi');
  } catch (err) {
    assert.equal(err instanceof WebhookValidationError, true);
    assert.equal(classifyError(err), 'INVALID_SIGNATURE: Header tanda tangan webhook tidak valid.');
  }

  assert.throws(
    () =>
      processChannelWebhook('sig_v1_valid_token_001', {
        channel: 'card',
        last4: '42',
        authorized: true,
      }),
    WebhookValidationError,
  );
  assert.equal(classifyError(new Error('DB putus')), 'SYSTEM_ERROR: DB putus');
});
