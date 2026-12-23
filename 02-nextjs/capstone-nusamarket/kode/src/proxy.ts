// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';

export function buildNusaCspHeader(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data: blob:",
    "object-src 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function proxy(request: NextRequest) {
  if (
    request.nextUrl.pathname.startsWith('/account') &&
    !request.cookies.has('nusamarket_session')
  ) {
    const homeUrl = new URL('/', request.url);
    homeUrl.searchParams.set('auth', 'required');
    return NextResponse.redirect(homeUrl);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = buildNusaCspHeader(nonce);

  const reqHeaders = new Headers(request.headers);
  reqHeaders.set('x-nonce', nonce);
  reqHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({
    request: { headers: reqHeaders },
  });
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('x-nonce', nonce);
  return response;
}
