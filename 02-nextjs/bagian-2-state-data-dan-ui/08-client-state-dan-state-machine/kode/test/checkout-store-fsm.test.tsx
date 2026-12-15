// File: test/checkout-store-fsm.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { CheckoutStepper } from '../src/components/checkout-stepper';
import {
  CheckoutStoreProvider,
  useCheckoutStore,
} from '../src/components/checkout-store-provider';
import { transitionCheckout, type CheckoutState } from '../src/lib/checkout-fsm';

afterEach(() => {
  cleanup();
});

function ProbeTree({ label }: { label: string }) {
  const count = useCheckoutStore((s) =>
    s.machine.step === 'paid' ? 0 : s.machine.items.length,
  );
  const addItem = useCheckoutStore((s) => s.addItem);

  return (
    <div>
      <span data-testid={`count-${label}`}>{count}</span>
      <button
        type="button"
        onClick={() =>
          addItem({ id: 'NM-999', name: 'Tenun Sikka', priceIdr: 420000, quantity: 1 })
        }
      >
        Tambah-{label}
      </button>
    </div>
  );
}

describe('Modul 08 Next.js — Per-Tree Zustand Store & Checkout FSM', () => {
  it('mencegah impossible state melalui transitionCheckout', () => {
    const initial: CheckoutState = {
      step: 'cart',
      items: [{ id: 'NM-101', name: 'Kopi Gayo', priceIdr: 85000, quantity: 1 }],
    };

    const illegal = transitionCheckout(initial, { type: 'CONFIRM_QRIS_PAID' });
    expect(illegal.step).toBe('cart');

    const shipping = transitionCheckout(initial, { type: 'PROCEED_TO_SHIPPING' });
    expect(shipping.step).toBe('shipping');
  });

  it('mengisolasi instance Zustand per pohon Provider agar tidak bocor antar-request', async () => {
    const user = userEvent.setup();
    render(
      <>
        <CheckoutStoreProvider
          initialItems={[{ id: 'A', name: 'Kopi', priceIdr: 50000, quantity: 1 }]}
        >
          <ProbeTree label="A" />
        </CheckoutStoreProvider>
        <CheckoutStoreProvider
          initialItems={[{ id: 'B', name: 'Teh', priceIdr: 30000, quantity: 1 }]}
        >
          <ProbeTree label="B" />
        </CheckoutStoreProvider>
      </>,
    );

    await user.click(screen.getByRole('button', { name: 'Tambah-A' }));
    expect(screen.getByTestId('count-A').textContent).toBe('2');
    expect(screen.getByTestId('count-B').textContent).toBe('1');
  });

  it('menjalankan alur checkout bertahap cart -> shipping -> qris_pending -> paid', async () => {
    const user = userEvent.setup();
    render(
      <CheckoutStoreProvider
        initialItems={[{ id: 'NM-101', name: 'Kopi Gayo', priceIdr: 85000, quantity: 2 }]}
      >
        <CheckoutStepper />
      </CheckoutStoreProvider>,
    );

    await user.click(screen.getByRole('button', { name: /lanjut ke pengiriman/i }));
    expect(screen.getByTestId('fsm-step').textContent).toContain('shipping');

    await user.click(screen.getByRole('button', { name: /buat tagihan qris/i }));
    expect(screen.getByTestId('fsm-step').textContent).toContain('qris_pending');

    await user.click(screen.getByRole('button', { name: /konfirmasi qris lunas/i }));
    expect(screen.getByTestId('paid-banner').textContent).toContain('INV-NM-001');
    expect(screen.getByTestId('paid-banner').textContent).toContain('170.000');
  });
});
