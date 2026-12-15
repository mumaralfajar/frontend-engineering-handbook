// File: test/server-actions.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { addToCartAction } from '../src/app/actions';
import { CartActionForm } from '../src/components/cart-action-form';

afterEach(() => {
  cleanup();
});

describe('Modul 06 Next.js — Server Actions, Zod 4 & useActionState', () => {
  it('menghitung subtotal integer IDR di server (BR-01/BR-02) dan mengabaikan harga client', async () => {
    const fd = new FormData();
    fd.set('productId', 'NM-101');
    fd.set('quantity', '3');
    fd.set('clientPrice', '1');

    const res = await addToCartAction({ status: 'idle', message: '' }, fd);
    expect(res.status).toBe('success');
    expect(res.subtotalIdr).toBe(255000);
  });

  it('menolak quantity tidak valid via Zod 4 dan menampilkan error di form useActionState', async () => {
    const user = userEvent.setup();
    render(<CartActionForm />);

    const qtyInput = screen.getByLabelText(/jumlah/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '0');
    await user.click(screen.getByRole('button', { name: /tambah ke keranjang/i }));

    await waitFor(() => {
      expect(screen.getByTestId('qty-error').textContent).toContain('Minimal pembelian 1 unit');
    });
  });
});
