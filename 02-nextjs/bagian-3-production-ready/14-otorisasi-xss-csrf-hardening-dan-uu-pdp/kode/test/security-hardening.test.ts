// File: test/security-hardening.test.ts
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { POST } from '../src/app/api/v1/orders/route';
import { maskEmail, maskNik } from '../src/lib/security-policy';
import { proxy } from '../src/proxy';

describe('Modul 14 Next.js — CSP Nonce, CSRF Origin, ABAC & UU PDP', () => {
  it('membangkitkan CSP cryptographic nonce unik per request tanpa script unsafe-inline', () => {
    const r1 = proxy(new NextRequest('https://nusamarket.test/'));
    const r2 = proxy(new NextRequest('https://nusamarket.test/'));

    const n1 = r1.headers.get('x-nonce');
    const n2 = r2.headers.get('x-nonce');
    const csp = r1.headers.get('Content-Security-Policy') ?? '';

    expect(n1).toBeTruthy();
    expect(n1).not.toBe(n2);
    expect(csp).toContain(`'nonce-${n1}'`);
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  it('menolak request lintas-origin (403 CSRF) dan menegakkan ABAC serta masking UU PDP', async () => {
    const evilRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: { origin: 'https://evil.example', 'x-demo-user-id': 'cust-1' },
      }),
    );
    expect(evilRes.status).toBe(403);

    const otherUserRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: { origin: 'https://nusamarket.test', 'x-demo-user-id': 'cust-2' },
      }),
    );
    expect(otherUserRes.status).toBe(403);

    const okRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: { origin: 'https://nusamarket.test', 'x-demo-user-id': 'cust-1' },
      }),
    );
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as {
      customerEmailMasked: string;
      customerNikMasked: string;
    };
    expect(body.customerEmailMasked).toBe(maskEmail('rina.wijaya@nusamarket.test'));
    expect(body.customerNikMasked).toBe(maskNik('3273010101950001'));
  });
});
