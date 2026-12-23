// File: src/app/api/v1/orders/route.ts
import { NextResponse } from 'next/server';
import {
  canAccessOrder,
  extractCookieValue,
  isAllowedOrigin,
  maskEmail,
  maskNik,
  type OrderRecord,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '../../../../lib/security-policy';

const SAMPLE_ORDER: OrderRecord = {
  id: 'ORD-NM-88',
  ownerId: 'cust-1',
  customerEmail: 'rina.wijaya@nusamarket.test',
  customerNik: '3273010101950001',
  totalIdr: 170000,
};

const ALLOWED_ORIGINS: readonly string[] = [
  'https://nusamarket.test',
  'http://127.0.0.1:3000',
  'http://localhost:3000',
];

export async function POST(request: Request): Promise<Response> {
  if (!isAllowedOrigin(request, ALLOWED_ORIGINS)) {
    return NextResponse.json({ error: 'CSRF origin ditolak.' }, { status: 403 });
  }

  const token = extractCookieValue(request.headers.get('cookie'), SESSION_COOKIE_NAME);
  const claims = verifySessionToken(token);
  if (!claims) {
    return NextResponse.json({ error: 'Unauthorized: cookie sesi tidak valid.' }, { status: 401 });
  }

  if (!canAccessOrder({ userId: claims.userId, role: claims.role }, SAMPLE_ORDER)) {
    return NextResponse.json({ error: 'Akses pesanan ditolak (ABAC).' }, { status: 403 });
  }

  return NextResponse.json({
    id: SAMPLE_ORDER.id,
    totalIdr: SAMPLE_ORDER.totalIdr,
    customerEmailMasked: maskEmail(SAMPLE_ORDER.customerEmail),
    customerNikMasked: maskNik(SAMPLE_ORDER.customerNik),
  });
}
