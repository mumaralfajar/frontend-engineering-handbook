// File: test/dal-cache-context.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { CartBadgeButton, CartProvider } from '../src/components/cart-provider';
import {
  getDalQueryCount,
  getPublicCatalogCached,
  resetDalQueryCount,
} from '../src/server/product-dal';

afterEach(() => {
  cleanup();
  resetDalQueryCount();
});

describe('Modul 04 Next.js — server-only DAL, React cache() & Context Subtree', () => {
  it('menyaring supplierCostIdr (BR-04) dari DTO publik DAL', async () => {
    const items = await getPublicCatalogCached();
    expect(items.length).toBe(2);
    expect('supplierCostIdr' in (items[0] as unknown as Record<string, unknown>)).toBe(false);
    expect(getDalQueryCount()).toBe(1);
  });

  it('mempertahankan fungsi Context CartProvider pada subtree Client tanpa memblokir children', async () => {
    const user = userEvent.setup();
    render(
      <CartProvider>
        <p data-testid="ssr-child">Katalog SSR</p>
        <CartBadgeButton />
      </CartProvider>,
    );

    expect(screen.getByTestId('ssr-child').textContent).toBe('Katalog SSR');
    await user.click(screen.getByTestId('cart-btn'));
    expect(screen.getByTestId('cart-btn').textContent).toBe('Keranjang (1)');
  });
});
