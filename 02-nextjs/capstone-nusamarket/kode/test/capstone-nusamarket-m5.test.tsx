// File: test/capstone-nusamarket-m5.test.tsx
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import {
  buildHreflangAlternates,
  formatZonedDateTime,
  getDictionary,
} from '../src/lib/i18n';
import {
  buildProductJsonLd,
  serializeSafeJsonLd,
} from '../src/lib/seo-schema';
import robots from '../src/app/robots';
import sitemap from '../src/app/sitemap';
import {
  InMemoryPostgresBffRepo,
  getPostgresPoolConfig,
} from '../src/server/dal/postgres-checkout-dal';
import { POST as checkoutBffPost } from '../src/app/api/v1/checkout-bff/route';
import { sanitizeAiMarkdown } from '../src/lib/ai-assistant';
import { POST as assistantPost } from '../src/app/api/ai/assistant/route';

describe('Capstone NusaMarket — Milestone M5 (i18n, SEO, PostgreSQL BFF & AI Assistant)', () => {
  it('menyediakan kamus [locale] id/en, hreflang, waktu WIB, dan JSON-LD aman XSS', () => {
    expect(getDictionary('id').title).toContain('NusaMarket');
    expect(getDictionary('en').title).toContain('NusaMarket');
    const alt = buildHreflangAlternates('https://nusamarket.test', '/products');
    expect(alt.languages['id-ID']).toBe('https://nusamarket.test/id/products');
    expect(alt.languages['en-US']).toBe('https://nusamarket.test/en/products');
    expect(formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WIB')).toContain('10.00 WIB');

    const safeJson = serializeSafeJsonLd(
      buildProductJsonLd({
        slug: 'kopi',
        name: 'Kopi </script><script>alert(1)</script>',
        description: 'Aman',
        priceIdr: 85000,
      })
    );
    expect(safeJson).not.toContain('</script>');
    expect(sitemap().some((entry) => entry.url.endsWith('/id'))).toBe(true);
    const rb = robots();
    const rules = Array.isArray(rb.rules) ? rb.rules[0] : rb.rules;
    expect(rules?.disallow).toContain('/checkout');
  });

  it('menjalankan transaksi BFF PostgreSQL idempotent dengan singleton pool', async () => {
    const pool = getPostgresPoolConfig();
    expect(pool.connectionString).toContain('55433');

    const repo = new InMemoryPostgresBffRepo();
    const first = await repo.executeCheckout({
      idempotencyKey: 'm5-idem-1',
      productId: 'nm-01',
      quantity: 2,
    });
    const replay = await repo.executeCheckout({
      idempotencyKey: 'm5-idem-1',
      productId: 'nm-01',
      quantity: 2,
    });
    expect(replay.deduplicated).toBe(true);
    expect(replay.orderId).toBe(first.orderId);
    expect(repo.getStock('nm-01')).toBe(10);

    const unauthCheckout = new NextRequest('https://nusamarket.test/api/v1/checkout-bff', {
      method: 'POST',
      headers: { 'idempotency-key': 'm5-api-unauth' },
      body: JSON.stringify({ productId: 'nm-01', quantity: 1 }),
    });
    expect((await checkoutBffPost(unauthCheckout)).status).toBe(401);

    const req = new NextRequest('https://nusamarket.test/api/v1/checkout-bff', {
      method: 'POST',
      headers: {
        'x-session-id': 'sess-m5',
        'idempotency-key': 'm5-api-1',
      },
      body: JSON.stringify({ productId: 'nm-01', quantity: 1 }),
    });
    const res = await checkoutBffPost(req);
    expect(res.status).toBe(200);
  });

  it('mengalirkan asisten belanja AI SSE dengan sanitasi Markdown anti-XSS', async () => {
    const cleaned = sanitizeAiMarkdown(
      'Rekomendasi <script>evil()</script> [klik](javascript:alert(1))'
    );
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('javascript:');

    const unauth = new NextRequest('https://nusamarket.test/api/ai/assistant', {
      method: 'POST',
      body: JSON.stringify({ query: 'kopi' }),
    });
    expect((await assistantPost(unauth)).status).toBe(401);

    const auth = new NextRequest('https://nusamarket.test/api/ai/assistant', {
      method: 'POST',
      headers: { 'x-session-id': 'sess-m5' },
      body: JSON.stringify({ query: 'kopi' }),
    });
    const res = await assistantPost(auth);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/event-stream');
    expect(await res.text()).toContain('Kopi Arabika Gayo 250g');
  });
});
