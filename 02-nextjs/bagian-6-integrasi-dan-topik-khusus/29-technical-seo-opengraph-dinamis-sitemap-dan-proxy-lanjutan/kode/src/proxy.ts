// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';
import {
  assignAbBucketHeader,
  resolveCanonicalRedirect,
} from '@/lib/seo-schema';

export function proxy(request: NextRequest) {
  const redirectPath = resolveCanonicalRedirect(request.nextUrl.pathname);
  if (redirectPath) {
    const target = new URL(redirectPath, request.url);
    target.search = request.nextUrl.search;
    return NextResponse.redirect(target, 308);
  }

  const visitorId =
    request.cookies.get('nm_vid')?.value ??
    request.headers.get('x-visitor-id') ??
    'guest';
  const reqHeaders = new Headers(request.headers);
  reqHeaders.set('x-nusamarket-ab', assignAbBucketHeader(visitorId));

  return NextResponse.next({
    request: { headers: reqHeaders },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
