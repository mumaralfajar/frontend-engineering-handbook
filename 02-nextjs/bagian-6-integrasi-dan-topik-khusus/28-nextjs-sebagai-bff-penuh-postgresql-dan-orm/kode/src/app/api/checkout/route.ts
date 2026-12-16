// File: src/app/api/checkout/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { InMemoryPostgresCheckoutRepo } from '@/server/db/checkout-tx';
import { getDbPoolConfig } from '@/server/db/pool-singleton';

const BodySchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive().max(20),
});

const defaultRepo = new InMemoryPostgresCheckoutRepo();

export async function POST(request: NextRequest) {
  const idempotencyKey = request.headers.get('idempotency-key')?.trim();
  if (!idempotencyKey) {
    return NextResponse.json(
      { error: 'Header Idempotency-Key wajib disertakan.' },
      { status: 400 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Body JSON tidak valid.' }, { status: 400 });
  }

  const parsed = BodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Payload checkout tidak valid.' },
      { status: 400 }
    );
  }

  try {
    const pool = getDbPoolConfig();
    const order = await defaultRepo.executeCheckout({
      idempotencyKey,
      productId: parsed.data.productId,
      quantity: parsed.data.quantity,
    });
    return NextResponse.json(
      { order, poolTarget: new URL(pool.connectionString).host },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Checkout gagal.';
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
