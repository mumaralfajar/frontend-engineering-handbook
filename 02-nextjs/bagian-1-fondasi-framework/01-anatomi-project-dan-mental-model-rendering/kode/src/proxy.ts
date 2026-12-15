// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const region = request.headers.get('x-region-override') ?? 'ID-JKT';
  response.headers.set('x-nusamarket-region', region);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
