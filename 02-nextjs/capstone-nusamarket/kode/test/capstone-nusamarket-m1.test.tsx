// File: test/capstone-nusamarket-m1.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { addNusaCartAction } from '../src/app/actions/cart-actions';
import EditorialArticlePage from '../src/app/articles/[slug]/page';
import { AddToCartForm } from '../src/components/add-to-cart-form';
import {
  formatIdrInteger,
  listPublicProducts,
} from '../src/server/catalog-dal';

afterEach(() => {
  cleanup();
});

describe('Capstone NusaMarket Milestone M1 — SSR, DAL server-only & Server Actions', () => {
  it('menyaring supplierCostIdr (BR-04) dan memformat integer IDR (BR-02)', async () => {
    const products = await listPublicProducts({ category: 'kopi' });
    expect(products.length).toBe(1);
    expect(products[0]?.id).toBe('NM-101');
    expect('supplierCostIdr' in (products[0] as unknown as Record<string, unknown>)).toBe(false);
    expect(formatIdrInteger(85000)).toContain('85.000');
    expect(() => formatIdrInteger(85000.5)).toThrow(/BR-02/i);
  });

  it('menghitung subtotal keranjang di server (BR-01) dan me-render editorial SSR', async () => {
    const fd = new FormData();
    fd.set('productId', 'NM-102');
    fd.set('quantity', '2');
    fd.set('tamperedPrice', '100');

    const res = await addNusaCartAction({ status: 'idle', message: '' }, fd);
    expect(res.status).toBe('success');
    expect(res.subtotalIdr).toBe(840000);

    const articleJsx = await EditorialArticlePage({
      params: Promise.resolve({ slug: 'jejak-kopi-gayo' }),
    });
    render(articleJsx);
    expect(screen.getByTestId('article-title').textContent).toContain('Jejak Kopi Arabika');
  });

  it('menampilkan error validasi Zod 4 pada AddToCartForm useActionState', async () => {
    const user = userEvent.setup();
    const products = await listPublicProducts();
    render(<AddToCartForm products={products} />);

    const qtyInput = screen.getByLabelText(/jumlah/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '0');
    await user.click(screen.getByRole('button', { name: /tambah ke keranjang/i }));

    await waitFor(() => {
      expect(screen.getByTestId('cart-qty-error').textContent).toContain('Minimal pembelian 1 unit');
    });
  });
});
