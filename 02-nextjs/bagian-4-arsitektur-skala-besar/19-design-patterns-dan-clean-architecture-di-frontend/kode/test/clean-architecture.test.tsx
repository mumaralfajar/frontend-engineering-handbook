// File: test/clean-architecture.test.tsx
import { describe, expect, it } from 'vitest';
import { createPaymentFacadeAction } from '../src/app/actions/payment-facade';
import { executeCheckoutUseCase, type CatalogPricePort } from '../src/domain/checkout-usecase';

describe('Modul 19 Next.js — Clean Architecture, Strategy & Server Action Facade', () => {
  it('menguji domain use-case murni dan Strategy QRIS vs VA tanpa Next.js runtime', async () => {
    const fakePort: CatalogPricePort = {
      async findUnitPriceIdr(id) {
        return id === 'DEMO-1' ? 50000 : null;
      },
    };

    const qris = await executeCheckoutUseCase(fakePort, {
      productId: 'DEMO-1',
      quantity: 2,
      method: 'QRIS',
    });
    expect(qris?.totalIdr).toBe(100000);
    expect(qris?.adminFeeIdr).toBe(0);

    const va = await executeCheckoutUseCase(fakePort, {
      productId: 'DEMO-1',
      quantity: 2,
      method: 'VA_BCA',
    });
    expect(va?.totalIdr).toBe(102500);
    expect(va?.adminFeeIdr).toBe(2500);
  });

  it('memvalidasi input dan menghitung harga server via createPaymentFacadeAction', async () => {
    const fd = new FormData();
    fd.set('productId', 'NM-101');
    fd.set('quantity', '2');
    fd.set('method', 'VA_BCA');

    const res = await createPaymentFacadeAction(fd);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.outcome.subtotalIdr).toBe(170000);
      expect(res.outcome.totalIdr).toBe(172500);
    }
  });
});
