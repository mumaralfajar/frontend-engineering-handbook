// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';
import { detectPreferredLocale, isSupportedLocale } from '@/lib/i18n';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const firstSegment = pathname.split('/')[1];

  if (pathname === '/') {
    const locale = detectPreferredLocale(
      request.cookies.get('nm_locale')?.value,
      request.headers.get('accept-language') ?? undefined
    );
    return NextResponse.redirect(new URL(`/${locale}`, request.url));
  }

  const locale = isSupportedLocale(firstSegment) ? firstSegment : 'id';
  const reqHeaders = new Headers(request.headers);
  reqHeaders.set('x-nusamarket-locale', locale);

  return NextResponse.next({
    request: { headers: reqHeaders },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
