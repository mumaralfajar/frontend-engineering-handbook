// File: src/components/cart-action-form.tsx
'use client';

import { useActionState } from 'react';
import { addToCartAction, type CartActionState } from '../app/actions';

const INITIAL_STATE: CartActionState = {
  status: 'idle',
  message: '',
};

export function CartActionForm({
  action = addToCartAction,
}: {
  action?: (prev: CartActionState, formData: FormData) => Promise<CartActionState>;
}) {
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);

  return (
    <form action={formAction} aria-label="Form tambah ke keranjang">
      <div>
        <label htmlFor="productId">Produk:</label>
        <select id="productId" name="productId" defaultValue="NM-101">
          <option value="NM-101">Kopi Arabika Gayo 250g (Rp 85.000)</option>
          <option value="NM-102">Tenun Ikat Sikka (Rp 420.000)</option>
        </select>
      </div>

      <div>
        <label htmlFor="quantity">Jumlah:</label>
        <input id="quantity" name="quantity" type="number" defaultValue={1} />
        {state.fieldErrors?.quantity?.[0] ? (
          <p role="alert" data-testid="qty-error">
            {state.fieldErrors.quantity[0]}
          </p>
        ) : null}
      </div>

      <button type="submit" disabled={isPending}>
        {isPending ? 'Menambahkan...' : 'Tambah ke Keranjang'}
      </button>

      {state.message ? (
        <p role="status" data-testid="action-status">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
