// File: test/checkout-fsm.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { transitionCheckout, type CheckoutState } from '../src/checkout-fsm.ts';

test('transitionCheckout menjaga retryable flag, BACK_TO_EDIT in-flight, dan penolakan saat keranjang kosong', () => {
  const emptySubmit = transitionCheckout(
    { status: 'editing', itemCount: 0 },
    { type: 'SUBMIT', idempotencyKey: 'idem-0' },
  );
  assert.deepEqual(emptySubmit, { status: 'failed', reason: 'Keranjang kosong', canRetry: false });

  // Kegagalan canRetry: false tidak boleh bisa di-SUBMIT ulang secara langsung
  const blockedRetry = transitionCheckout(emptySubmit, { type: 'SUBMIT', idempotencyKey: 'idem-0b' });
  assert.equal(blockedRetry.status, 'failed');

  let state: CheckoutState = { status: 'editing', itemCount: 2 };
  state = transitionCheckout(state, { type: 'SUBMIT', idempotencyKey: 'idem-1' });
  assert.deepEqual(state, { status: 'submitting', idempotencyKey: 'idem-1' });

  // BACK_TO_EDIT tidak boleh memotong transaksi saat sedang in-flight submitting
  const stillSubmitting = transitionCheckout(state, { type: 'BACK_TO_EDIT', itemCount: 2 });
  assert.equal(stillSubmitting.status, 'submitting');

  // Kegagalan sementara canRetry: true mengizinkan retry maupun kembali mengedit
  const retryableFail = transitionCheckout(state, {
    type: 'PAYMENT_FAIL',
    reason: 'Gateway sibuk',
    canRetry: true,
  });
  assert.equal(retryableFail.status, 'failed');
  const backToEdit = transitionCheckout(retryableFail, { type: 'BACK_TO_EDIT', itemCount: 3 });
  assert.deepEqual(backToEdit, { status: 'editing', itemCount: 3 });

  const resubmitted = transitionCheckout(retryableFail, { type: 'SUBMIT', idempotencyKey: 'idem-retry' });
  assert.deepEqual(resubmitted, { status: 'submitting', idempotencyKey: 'idem-retry' });

  state = transitionCheckout(resubmitted, { type: 'PAYMENT_OK', receiptCode: 'RC-99', totalIdr: 222_000 });
  assert.deepEqual(state, { status: 'paid', receiptCode: 'RC-99', totalIdr: 222_000 });

  const afterPaid = transitionCheckout(state, { type: 'SUBMIT', idempotencyKey: 'idem-2' });
  assert.equal(afterPaid.status, 'paid');
});
