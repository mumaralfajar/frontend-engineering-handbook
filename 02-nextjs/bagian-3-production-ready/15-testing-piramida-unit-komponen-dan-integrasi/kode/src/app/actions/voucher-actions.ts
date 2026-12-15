// File: src/app/actions/voucher-actions.ts
'use server';

import { z } from 'zod';
import { calculateDiscountedTotalIdr } from '../../server/voucher-dal';

const VoucherInputSchema = z.object({
  subtotalIdr: z.coerce.number().int().positive(),
  voucherCode: z.string().max(20).optional(),
});

export async function applyVoucherAction(formData: FormData): Promise<{
  readonly ok: boolean;
  readonly finalTotalIdr?: number;
  readonly error?: string;
}> {
  const parsed = VoucherInputSchema.safeParse({
    subtotalIdr: formData.get('subtotalIdr'),
    voucherCode: formData.get('voucherCode') ?? undefined,
  });

  if (!parsed.success) {
    return { ok: false, error: 'Input voucher tidak valid.' };
  }

  return {
    ok: true,
    finalTotalIdr: calculateDiscountedTotalIdr(parsed.data.subtotalIdr, parsed.data.voucherCode),
  };
}
