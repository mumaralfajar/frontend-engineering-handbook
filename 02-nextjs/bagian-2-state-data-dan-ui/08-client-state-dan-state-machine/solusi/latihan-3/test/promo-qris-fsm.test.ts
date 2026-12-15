// File: test/promo-qris-fsm.test.ts
import { describe, expect, it } from 'vitest';
import { transitionPromoCheckout } from '../src/promo-qris-fsm';

describe('Latihan 3 — FSM Promo & QRIS Timeout', () => {
  it('menghitung diskon integer dan menangani timeout serta retry QRIS', () => {
    const s1 = transitionPromoCheckout(
      { step: 'cart', subtotalIdr: 100000, discountIdr: 0 },
      { type: 'APPLY_PROMO', discountIdr: 15000 },
    );
    const s2 = transitionPromoCheckout(s1, { type: 'CREATE_QRIS', invoiceId: 'INV-1' });
    expect(s2).toEqual({ step: 'qris_pending', payableIdr: 85000, invoiceId: 'INV-1' });

    const s3 = transitionPromoCheckout(s2, { type: 'EXPIRE_QRIS' });
    expect(s3).toEqual({ step: 'expired', payableIdr: 85000 });

    const s4 = transitionPromoCheckout(s3, { type: 'RETRY_PAYMENT', newInvoiceId: 'INV-2' });
    expect(s4).toEqual({ step: 'qris_pending', payableIdr: 85000, invoiceId: 'INV-2' });
  });
});
