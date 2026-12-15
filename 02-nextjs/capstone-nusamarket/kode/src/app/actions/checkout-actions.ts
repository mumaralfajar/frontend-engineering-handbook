// File: src/app/actions/checkout-actions.ts
'use server';

import { updateTag } from 'next/cache';
import { z } from 'zod';
import { createIdempotentQrisInvoice } from '../../server/qris-checkout-dal';

const QrisCheckoutSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().min(1, 'Minimal pembelian 1 unit').max(20),
  idempotencyKey: z.string().min(8, 'Idempotency key minimal 8 karakter'),
});

export interface QrisCheckoutActionState {
  readonly status: 'idle' | 'success' | 'error';
  readonly message: string;
  readonly invoiceId?: string;
  readonly totalIdr?: number;
  readonly deduplicated?: boolean;
}

export async function createQrisCheckoutAction(
  _prev: QrisCheckoutActionState,
  formData: FormData,
): Promise<QrisCheckoutActionState> {
  const parsed = QrisCheckoutSchema.safeParse({
    productId: formData.get('productId'),
    quantity: formData.get('quantity'),
    idempotencyKey: formData.get('idempotencyKey'),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Input checkout tidak valid.',
    };
  }

  const invoice = await createIdempotentQrisInvoice(parsed.data);
  if (!invoice) {
    return {
      status: 'error',
      message: 'Produk tidak ditemukan atau nominal tidak valid.',
    };
  }

  updateTag('nusamarket-catalog');

  return {
    status: 'success',
    message: `Tagihan QRIS ${invoice.invoiceId} siap dibayar.`,
    invoiceId: invoice.invoiceId,
    totalIdr: invoice.totalIdr,
    deduplicated: invoice.deduplicated,
  };
}
