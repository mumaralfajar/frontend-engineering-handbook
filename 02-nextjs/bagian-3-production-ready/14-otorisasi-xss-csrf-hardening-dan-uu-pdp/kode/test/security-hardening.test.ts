// File: test/security-hardening.test.ts
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../src/app/api/v1/orders/route';
import {
  maskEmail,
  maskNik,
  resolveSessionSecret,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '../src/lib/security-policy';
import { proxy } from '../src/proxy';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Modul 14 Next.js — CSP Nonce, CSRF Origin, ABAC & UU PDP', () => {
  it('membangkitkan CSP cryptographic nonce unik per request tanpa unsafe-inline pada script-src maupun style-src', () => {
    const r1 = proxy(new NextRequest('https://nusamarket.test/'));
    const r2 = proxy(new NextRequest('https://nusamarket.test/'));

    const n1 = r1.headers.get('x-nonce');
    const n2 = r2.headers.get('x-nonce');
    const csp = r1.headers.get('Content-Security-Policy') ?? '';

    expect(n1).toBeTruthy();
    expect(n1).not.toBe(n2);
    expect(csp).toContain(`script-src 'self' 'nonce-${n1}' 'strict-dynamic'`);
    expect(csp).toContain(`style-src 'self' 'nonce-${n1}'`);
    expect(csp).not.toContain("'unsafe-inline'");
  });

  it('gagal tertutup bila SESSION_SECRET kosong di luar development/test', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', '');
    expect(() => resolveSessionSecret()).toThrow(/SESSION_SECRET/);
  });

  it('menolak skema origin yang berbeda (403 CSRF), header identitas palsu (401), dan menegakkan ABAC + masking UU PDP', async () => {
    const cust1Token = signSessionToken({
      userId: 'cust-1',
      role: 'CUSTOMER',
      exp: Date.now() + 60_000,
    });
    const cust2Token = signSessionToken({
      userId: 'cust-2',
      role: 'CUSTOMER',
      exp: Date.now() + 60_000,
    });

    const evilRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: {
          origin: 'https://evil.example',
          cookie: `${SESSION_COOKIE_NAME}=${cust1Token}`,
        },
      }),
    );
    expect(evilRes.status).toBe(403);

    const wrongSchemeRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: {
          origin: 'http://nusamarket.test',
          cookie: `${SESSION_COOKIE_NAME}=${cust1Token}`,
        },
      }),
    );
    expect(wrongSchemeRes.status).toBe(403);

    // Header x-demo-user-id tidak lagi dipercaya tanpa cookie sesi terverifikasi.
    const noCookieRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: {
          origin: 'https://nusamarket.test',
          'x-demo-user-id': 'cust-1',
        },
      }),
    );
    expect(noCookieRes.status).toBe(401);

    const otherUserRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: {
          origin: 'https://nusamarket.test',
          cookie: `${SESSION_COOKIE_NAME}=${cust2Token}`,
        },
      }),
    );
    expect(otherUserRes.status).toBe(403);

    const okRes = await POST(
      new Request('https://nusamarket.test/api/v1/orders', {
        method: 'POST',
        headers: {
          origin: 'https://nusamarket.test',
          cookie: `${SESSION_COOKIE_NAME}=${cust1Token}`,
        },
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
