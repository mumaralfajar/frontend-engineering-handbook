// File: src/app/api/auth/refresh/route.ts
import { NextResponse } from 'next/server';
import { requireSession } from '../../../../server/auth-dal';
import { buildSessionSetCookieHeader, signSessionToken } from '../../../../server/session-cookie';

export async function POST(request: Request): Promise<Response> {
  try {
    const current = await requireSession(request.headers.get('cookie'));
    const renewed = signSessionToken({
      userId: current.userId,
      role: current.role,
      exp: Date.now() + 3600_000,
    });
    return new Response(JSON.stringify({ refreshed: true }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Set-Cookie': buildSessionSetCookieHeader(renewed),
      },
    });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
