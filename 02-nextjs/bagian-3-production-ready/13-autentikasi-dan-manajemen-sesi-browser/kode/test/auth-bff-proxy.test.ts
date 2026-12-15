// File: test/auth-bff-proxy.test.ts
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { GET as authCallbackGet } from '../src/app/api/auth/callback/route';
import { proxy } from '../src/proxy';
import { requireSession } from '../src/server/auth-dal';
import {
  createPkcePair,
  signSessionToken,
  verifySessionToken,
} from '../src/server/session-cookie';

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

  it('mewajibkan verifikasi tanda tangan sesi ulang di DAL dan menerbitkan HttpOnly cookie di BFF', async () => {
    await expect(requireSession('nusamarket_session=forged.token')).rejects.toThrow(/UNAUTHORIZED/);

    const res = await authCallbackGet(new Request('https://nusamarket.test/api/auth/callback?code=abc'));
    expect(res.status).toBe(200);
    const setCookie = res.headers.get('Set-Cookie') ?? '';
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');

    const cookiePair = setCookie.split(';')[0] ?? '';
    const verified = await requireSession(cookiePair);
    expect(verified.userId).toBe('cust-nusa-01');
  });
});
