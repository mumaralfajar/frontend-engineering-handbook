// File: src/app/api/auth/callback/route.ts
import { NextResponse } from 'next/server';
import { buildSessionSetCookieHeader, signSessionToken } from '../../../../server/session-cookie';

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  if (!code) {
    return NextResponse.json({ error: 'Authorization code wajib ada.' }, { status: 400 });
  }

  const token = signSessionToken({
    userId: 'cust-nusa-01',
    role: 'CUSTOMER',
    exp: Date.now() + 3600_000,
  });

  return new Response(JSON.stringify({ authenticated: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': buildSessionSetCookieHeader(token),
    },
  });
}
