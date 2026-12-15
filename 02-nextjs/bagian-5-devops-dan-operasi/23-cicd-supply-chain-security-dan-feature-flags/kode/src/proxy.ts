// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';
import { CHECKOUT_V2_FLAG, evaluateBooleanFlag } from '@/lib/feature-flags';

export function proxy(request: NextRequest) {
  const targetingKey =
    request.cookies.get('nm_uid')?.value ??
    request.headers.get('x-user-id') ??
    'anonymous';
  const tenantId = request.headers.get('x-tenant-id') ?? undefined;

  const enabled = evaluateBooleanFlag(CHECKOUT_V2_FLAG, {
    targetingKey,
    tenantId,
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nusamarket-checkout-v2', enabled ? 'on' : 'off');

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
