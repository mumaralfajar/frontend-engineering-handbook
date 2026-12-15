// File: src/hmac-cookie.ts
import { createHmac, timingSafeEqual } from 'node:crypto';

export function signPayload(data: { sub: string; exp: number }, secret: string): string {
  const body = Buffer.from(JSON.stringify(data)).toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyPayload(token: string, secret: string, now = Date.now()): { sub: string; exp: number } | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as { sub: string; exp: number };
  return parsed.exp > now ? parsed : null;
}
