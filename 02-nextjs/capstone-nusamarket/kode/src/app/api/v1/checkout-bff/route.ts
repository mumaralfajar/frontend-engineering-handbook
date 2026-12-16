// File: src/app/api/v1/checkout-bff/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  InMemoryPostgresBffRepo,
  getPostgresPoolConfig,
} from '../../../../server/dal/postgres-checkout-dal';

const CheckoutPayloadSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive().max(20),
});

const globalForRepo = globalThis as typeof globalThis & {
  __capstoneBffRepo?: InMemoryPostgresBffRepo;
};

function getRepo(): InMemoryPostgresBffRepo {
  if (!globalForRepo.__capstoneBffRepo) {
    globalForRepo.__capstoneBffRepo = new InMemoryPostgresBffRepo();
  }
  return globalForRepo.__capstoneBffRepo;
}

export async function POST(request: NextRequest) {
  const sessionId =
    request.headers.get('x-session-id')?.trim() ??
    request.cookies.get('nusamarket_session')?.value?.trim();
  if (!sessionId) {
    return NextResponse.json(
      { error: 'Sesi pengguna terautentikasi wajib untuk checkout BFF.' },
      { status: 401 }
    );
  }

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

  const parsed = CheckoutPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Payload tidak valid.' }, { status: 400 });
  }

  try {
    const pool = getPostgresPoolConfig();
    const order = await getRepo().executeCheckout({
      idempotencyKey,
      productId: parsed.data.productId,
      quantity: parsed.data.quantity,
    });
    return NextResponse.json(
      { order, dbHost: new URL(pool.connectionString).host },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Checkout gagal.';
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
