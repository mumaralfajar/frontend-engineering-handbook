// File: src/app/api/auth/callback/route.ts
import { NextResponse } from 'next/server';
import { extractCookieValue } from '../../../../server/auth-dal';
import {
  buildClearCookieHeader,
  buildHttpOnlyCookieHeader,
  buildSessionSetCookieHeader,
  consumeOAuthTransaction,
  exchangeAuthorizationCode,
  issueRefreshToken,
  OAUTH_STATE_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  safeEqualStrings,
  signSessionToken,
} from '../../../../server/session-cookie';

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  const clearStateHeaders = new Headers({
    'Content-Type': 'application/json',
    'Set-Cookie': buildClearCookieHeader(OAUTH_STATE_COOKIE_NAME),
  });

  if (!code || !state) {
    return new Response(
      JSON.stringify({ error: 'Authorization code dan state wajib ada.' }),
      { status: 400, headers: clearStateHeaders },
    );
  }

  const cookieState = extractCookieValue(request.headers.get('cookie'), OAUTH_STATE_COOKIE_NAME);
  if (!cookieState || !safeEqualStrings(cookieState, state)) {
    return new Response(
      JSON.stringify({ error: 'OAuth state tidak valid atau tidak cocok.' }),
      { status: 400, headers: clearStateHeaders },
    );
  }

  const tx = consumeOAuthTransaction(state);
  if (!tx) {
    return new Response(
      JSON.stringify({ error: 'Transaksi OAuth tidak ditemukan, kedaluwarsa, atau sudah dipakai.' }),
      { status: 400, headers: clearStateHeaders },
    );
  }

  const identity = exchangeAuthorizationCode({
    code,
    codeVerifier: tx.codeVerifier,
    expectedCodeChallenge: tx.codeChallenge,
    redirectUri: `${url.origin}${url.pathname}`,
    expectedRedirectUri: tx.redirectUri,
  });
  if (!identity) {
    return new Response(
      JSON.stringify({ error: 'Pertukaran authorization code/PKCE ditolak (simulasi IdP).' }),
      { status: 401, headers: clearStateHeaders },
    );
  }

  const sessionToken = signSessionToken({
    userId: identity.userId,
    role: identity.role,
    exp: Date.now() + 3600_000,
  });
  const refreshToken = issueRefreshToken(identity);

  const headers = new Headers({ 'Content-Type': 'application/json' });
  headers.append('Set-Cookie', buildSessionSetCookieHeader(sessionToken));
  headers.append('Set-Cookie', buildHttpOnlyCookieHeader(REFRESH_COOKIE_NAME, refreshToken, 7 * 24 * 3600));
  headers.append('Set-Cookie', buildClearCookieHeader(OAUTH_STATE_COOKIE_NAME));

  return new NextResponse(JSON.stringify({ authenticated: true, simulatedIdp: true }), {
    status: 200,
    headers,
  });
}
