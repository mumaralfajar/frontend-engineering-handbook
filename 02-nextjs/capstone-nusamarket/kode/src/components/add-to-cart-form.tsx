// File: src/components/add-to-cart-form.tsx
'use client';

import { useActionState } from 'react';
import { addNusaCartAction, type NusaCartActionState } from '../app/actions/cart-actions';
import type { PublicCatalogProduct } from '../server/catalog-dal';

const INITIAL_STATE: NusaCartActionState = { status: 'idle', message: '' };

export function AddToCartForm({
  products,
  action = addNusaCartAction,
}: {
  products: readonly PublicCatalogProduct[];
  action?: (prev: NusaCartActionState, fd: FormData) => Promise<NusaCartActionState>;
}) {
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);

  return (
    <form action={formAction} aria-label="Form keranjang NusaMarket">
      <label htmlFor="nm-product">Pilih Produk:</label>
      <select id="nm-product" name="productId" defaultValue={products[0]?.id ?? 'NM-101'}>
        {products.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>

      <label htmlFor="nm-qty">Jumlah:</label>
      <input id="nm-qty" name="quantity" type="number" defaultValue={1} />
      {state.fieldErrors?.quantity?.[0] ? (
        <p role="alert" data-testid="cart-qty-error">
          {state.fieldErrors.quantity[0]}
        </p>
      ) : null}

      <button type="submit" disabled={isPending}>
        {isPending ? 'Memproses...' : 'Tambah ke Keranjang'}
      </button>

      {state.message ? (
        <p role="status" data-testid="cart-action-status">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
