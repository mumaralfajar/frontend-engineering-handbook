// File: src/app/api/auth/refresh/route.ts
import { NextResponse } from 'next/server';
import { extractCookieValue } from '../../../../server/auth-dal';
import {
  buildClearCookieHeader,
  buildHttpOnlyCookieHeader,
  buildSessionSetCookieHeader,
  isAllowedAuthOrigin,
  REFRESH_COOKIE_NAME,
  rotateRefreshToken,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '../../../../server/session-cookie';

export async function POST(request: Request): Promise<Response> {
  if (!isAllowedAuthOrigin(request)) {
    return NextResponse.json({ error: 'CSRF origin ditolak.' }, { status: 403 });
  }

  const rawRefresh = extractCookieValue(request.headers.get('cookie'), REFRESH_COOKIE_NAME);
  const rotated = rotateRefreshToken(rawRefresh);
  if (!rotated) {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    headers.append('Set-Cookie', buildClearCookieHeader(SESSION_COOKIE_NAME));
    headers.append('Set-Cookie', buildClearCookieHeader(REFRESH_COOKIE_NAME));
    return new Response(
      JSON.stringify({ error: 'Refresh token tidak valid, kedaluwarsa, atau terdeteksi dipakai ulang.' }),
      { status: 401, headers },
    );
  }

  const renewedSession = signSessionToken(rotated.claims);
  const headers = new Headers({ 'Content-Type': 'application/json' });
  headers.append('Set-Cookie', buildSessionSetCookieHeader(renewedSession));
  headers.append(
    'Set-Cookie',
    buildHttpOnlyCookieHeader(REFRESH_COOKIE_NAME, rotated.refreshToken, 7 * 24 * 3600),
  );

  return new Response(JSON.stringify({ refreshed: true, simulatedStore: true }), {
    status: 200,
    headers,
  });
}
