// File: src/app/api/v1/orders/route.ts
import { NextResponse } from 'next/server';
import {
  canAccessOrder,
  isAllowedOrigin,
  maskEmail,
  maskNik,
  type OrderRecord,
} from '../../../../lib/security-policy';

const SAMPLE_ORDER: OrderRecord = {
  id: 'ORD-NM-88',
  ownerId: 'cust-1',
  customerEmail: 'rina.wijaya@nusamarket.test',
  customerNik: '3273010101950001',
  totalIdr: 170000,
};

export async function POST(request: Request): Promise<Response> {
  if (!isAllowedOrigin(request, ['nusamarket.test', '127.0.0.1:3000', 'localhost:3000'])) {
    return NextResponse.json({ error: 'CSRF origin ditolak.' }, { status: 403 });
  }

  const actorId = request.headers.get('x-demo-user-id') ?? '';
  if (!canAccessOrder({ userId: actorId, role: 'CUSTOMER' }, SAMPLE_ORDER)) {
    return NextResponse.json({ error: 'Akses pesanan ditolak (ABAC).' }, { status: 403 });
  }

  return NextResponse.json({
    id: SAMPLE_ORDER.id,
    totalIdr: SAMPLE_ORDER.totalIdr,
    customerEmailMasked: maskEmail(SAMPLE_ORDER.customerEmail),
    customerNikMasked: maskNik(SAMPLE_ORDER.customerNik),
  });
}
