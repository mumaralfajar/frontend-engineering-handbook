// File: src/app/actions/payment-facade.ts
'use server';

import { z } from 'zod';
import { executeCheckoutUseCase, type CheckoutOutcome } from '../../domain/checkout-usecase';
import { serverCatalogRepository } from '../../server/catalog-repository';

const PaymentFacadeSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(20),
  method: z.enum(['QRIS', 'VA_BCA']),
});

export type FacadeResult =
  | { readonly ok: true; readonly outcome: CheckoutOutcome }
  | { readonly ok: false; readonly message: string };

export async function createPaymentFacadeAction(formData: FormData): Promise<FacadeResult> {
  const parsed = PaymentFacadeSchema.safeParse({
    productId: formData.get('productId'),
    quantity: formData.get('quantity'),
    method: formData.get('method'),
  });

  if (!parsed.success) {
    return { ok: false, message: 'Input pembayaran tidak valid.' };
  }

  const outcome = await executeCheckoutUseCase(serverCatalogRepository, parsed.data);
  if (!outcome) {
    return { ok: false, message: 'Produk tidak ditemukan.' };
  }

  return { ok: true, outcome };
}
