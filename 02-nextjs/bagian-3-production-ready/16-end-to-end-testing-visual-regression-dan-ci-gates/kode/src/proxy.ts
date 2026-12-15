// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';

export function proxy(_request: NextRequest) {
  const res = NextResponse.next();
  res.headers.set('x-nusamarket-proxy', 'active');
  return res;
}
