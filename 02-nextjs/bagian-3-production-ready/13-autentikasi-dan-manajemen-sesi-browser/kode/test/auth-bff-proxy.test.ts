// File: test/auth-bff-proxy.test.ts
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET as authCallbackGet } from '../src/app/api/auth/callback/route';
import { POST as authRefreshPost } from '../src/app/api/auth/refresh/route';
import { proxy } from '../src/proxy';
import { requireSession } from '../src/server/auth-dal';
import {
  createPkcePair,
  OAUTH_STATE_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  resetAuthStoresForTest,
  resolveSessionSecret,
  signSessionToken,
  startOAuthTransaction,
  verifySessionToken,
} from '../src/server/session-cookie';

afterEach(() => {
  resetAuthStoresForTest();
  vi.unstubAllEnvs();
});

function getSetCookies(res: Response): string[] {
  return res.headers.getSetCookie();
}

describe('Modul 13 Next.js — Auth BFF, proxy.ts & Defense-in-Depth DAL', () => {
  it('membuat pasangan PKCE S256 serta menolak cookie yang dimodifikasi', () => {
    const pkce = createPkcePair();
    expect(pkce.codeVerifier.length).toBeGreaterThanOrEqual(32);
    expect(pkce.codeChallenge).not.toBe(pkce.codeVerifier);

    const token = signSessionToken({
      userId: 'cust-1',
      role: 'CUSTOMER',
      exp: Date.now() + 60_000,
    });
    expect(verifySessionToken(token)?.userId).toBe('cust-1');
    expect(verifySessionToken(`${token}tamper`)).toBeNull();
  });

  it('gagal tertutup (fail-closed) jika SESSION_SECRET kosong di luar development/test', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', '');
    expect(() => resolveSessionSecret()).toThrow(/SESSION_SECRET/);

    vi.stubEnv('SESSION_SECRET', 'prod-secret-min-32-chars-xxxxxxxxxx');
    expect(resolveSessionSecret()).toBe('prod-secret-min-32-chars-xxxxxxxxxx');
  });

  it('mengarahkan /account ke /login di proxy.ts bila cookie absen dan meneruskan jika ada', () => {
    const anonReq = new NextRequest('https://nusamarket.test/account');
    const redirectRes = proxy(anonReq);
    expect(redirectRes.status).toBe(307);
    expect(redirectRes.headers.get('location')).toContain('/login');

    const authedReq = new NextRequest('https://nusamarket.test/account', {
      headers: { cookie: 'nusamarket_session=any-cookie' },
    });
    const nextRes = proxy(authedReq);
    expect(nextRes.status).toBe(200);
  });

  it('mewajibkan state + cookie OAuth cocok dan menolak replay serta verifikasi ulang DAL', async () => {
    await expect(requireSession('nusamarket_session=forged.token')).rejects.toThrow(/UNAUTHORIZED/);

    const noStateRes = await authCallbackGet(
      new Request('https://nusamarket.test/api/auth/callback?code=abc'),
    );
    expect(noStateRes.status).toBe(400);

    const tx = startOAuthTransaction('https://nusamarket.test/api/auth/callback');
    const mismatchRes = await authCallbackGet(
      new Request(`https://nusamarket.test/api/auth/callback?code=valid-code&state=${tx.state}`, {
        headers: { cookie: `${OAUTH_STATE_COOKIE_NAME}=wrong-state` },
      }),
    );
    expect(mismatchRes.status).toBe(400);

    const okRes = await authCallbackGet(
      new Request(`https://nusamarket.test/api/auth/callback?code=valid-code&state=${tx.state}`, {
        headers: { cookie: `${OAUTH_STATE_COOKIE_NAME}=${tx.state}` },
      }),
    );
    expect(okRes.status).toBe(200);
    const setCookies = getSetCookies(okRes);
    const sessionCookie = setCookies.find((c) => c.startsWith('nusamarket_session=')) ?? '';
    const refreshCookie = setCookies.find((c) => c.startsWith(`${REFRESH_COOKIE_NAME}=`)) ?? '';
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).toContain('SameSite=Lax');
    expect(refreshCookie).toContain('HttpOnly');

    const verified = await requireSession(sessionCookie.split(';')[0] ?? '');
    expect(verified.userId).toBe('cust-nusa-01');

    // Replay transaksi state yang sudah dikonsumsi wajib ditolak.
    const replayRes = await authCallbackGet(
      new Request(`https://nusamarket.test/api/auth/callback?code=valid-code&state=${tx.state}`, {
        headers: { cookie: `${OAUTH_STATE_COOKIE_NAME}=${tx.state}` },
      }),
    );
    expect(replayRes.status).toBe(400);
  });

  it('menjaga /api/auth/refresh dengan CSRF Origin, rotasi single-use, dan deteksi reuse', async () => {
    const tx = startOAuthTransaction('https://nusamarket.test/api/auth/callback');
    const loginRes = await authCallbackGet(
      new Request(`https://nusamarket.test/api/auth/callback?code=valid-code&state=${tx.state}`, {
        headers: { cookie: `${OAUTH_STATE_COOKIE_NAME}=${tx.state}` },
      }),
    );
    const initialRefreshPair =
      getSetCookies(loginRes)
        .find((c) => c.startsWith(`${REFRESH_COOKIE_NAME}=`))
        ?.split(';')[0] ?? '';

    const csrfRes = await authRefreshPost(
      new Request('https://nusamarket.test/api/auth/refresh', {
        method: 'POST',
        headers: {
          origin: 'http://nusamarket.test',
          cookie: initialRefreshPair,
        },
      }),
    );
    expect(csrfRes.status).toBe(403);

    const rotatedRes = await authRefreshPost(
      new Request('https://nusamarket.test/api/auth/refresh', {
        method: 'POST',
        headers: {
          origin: 'https://nusamarket.test',
          cookie: initialRefreshPair,
        },
      }),
    );
    expect(rotatedRes.status).toBe(200);
    const nextRefreshPair =
      getSetCookies(rotatedRes)
        .find((c) => c.startsWith(`${REFRESH_COOKIE_NAME}=`))
        ?.split(';')[0] ?? '';
    expect(nextRefreshPair).not.toBe(initialRefreshPair);

    // Memakai ulang refresh token lama wajib ditolak dan mencabut token turunan di keluarga yang sama.
    const reuseRes = await authRefreshPost(
      new Request('https://nusamarket.test/api/auth/refresh', {
        method: 'POST',
        headers: {
          origin: 'https://nusamarket.test',
          cookie: initialRefreshPair,
        },
      }),
    );
    expect(reuseRes.status).toBe(401);

    const revokedFamilyRes = await authRefreshPost(
      new Request('https://nusamarket.test/api/auth/refresh', {
        method: 'POST',
        headers: {
          origin: 'https://nusamarket.test',
          cookie: nextRefreshPair,
        },
      }),
    );
    expect(revokedFamilyRes.status).toBe(401);
  });
});
