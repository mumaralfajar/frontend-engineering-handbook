// File: test/capstone-nusamarket-m2.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createQrisCheckoutAction } from '../src/app/actions/checkout-actions';
import { GET } from '../src/app/api/orders/[orderId]/stream/route';
import { HeroBanner } from '../src/components/hero-banner';
import { getCachedCatalogShell } from '../src/server/catalog-cache';
import { cacheEvents } from './next-cache-mock';

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => {
    const { priority: _p, ...rest } = props;
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...(rest as React.ImgHTMLAttributes<HTMLImageElement>)} alt={String(props.alt ?? '')} />;
  },
}));

beforeEach(() => {
  cacheEvents.length = 0;
});

afterEach(() => {
  cleanup();
});

describe('Capstone NusaMarket Milestone M2 — Cache Components, Media & QRIS SSE', () => {
  it('menggunakan cacheTag nusamarket-catalog dan memanggil updateTag saat checkout', async () => {
    const shellProducts = await getCachedCatalogShell();
    expect(shellProducts.length).toBeGreaterThanOrEqual(3);
    expect(cacheEvents).toContain('tag:nusamarket-catalog');

    const fd1 = new FormData();
    fd1.set('productId', 'NM-101');
    fd1.set('quantity', '2');
    fd1.set('idempotencyKey', 'idem-m2-test-001');

    const first = await createQrisCheckoutAction({ status: 'idle', message: '' }, fd1);
    expect(first.status).toBe('success');
    expect(first.totalIdr).toBe(170000);
    expect(first.deduplicated).toBe(false);
    expect(cacheEvents).toContain('update:nusamarket-catalog');

    const second = await createQrisCheckoutAction({ status: 'idle', message: '' }, fd1);
    expect(second.invoiceId).toBe(first.invoiceId);
    expect(second.deduplicated).toBe(true);
  });

  it('mengirim status pembayaran QRIS live via SSE ReadableStream tanpa polling', async () => {
    const res = await GET(new Request('https://nusamarket.test/api/orders/QRIS-NM-0001/stream'), {
      params: Promise.resolve({ orderId: 'QRIS-NM-0001' }),
    });
    expect(res.headers.get('Content-Type')).toContain('text/event-stream');
    const body = await res.text();
    expect(body).toContain('WAITING_PAYMENT');
    expect(body).toContain('PAID');
  });

  it('me-render hero image LCP dengan dimensi eksplisit dan sizes untuk nol CLS', () => {
    render(<HeroBanner />);
    const heroImg = screen.getByRole('img', { name: /kurasi produk lokal nusamarket/i });
    expect(heroImg.getAttribute('width')).toBe('1200');
    expect(heroImg.getAttribute('height')).toBe('630');
    expect(heroImg.getAttribute('sizes')).toBe('(max-width: 768px) 100vw, 1200px');
  });
});
