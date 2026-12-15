// File: src/app/actions/cart-actions.ts
'use server';

import { z } from 'zod';
import { formatIdrInteger, getServerProductPriceById } from '../../server/catalog-dal';

const AddToCartSchema = z.object({
  productId: z.string().min(1, 'Produk wajib dipilih.'),
  quantity: z.coerce
    .number()
    .int('Jumlah harus bilangan bulat.')
    .min(1, 'Minimal pembelian 1 unit.')
    .max(20, 'Maksimal pembelian 20 unit.'),
});

export interface NusaCartActionState {
  readonly status: 'idle' | 'success' | 'error';
  readonly message: string;
  readonly subtotalIdr?: number;
  readonly fieldErrors?: {
    readonly quantity?: readonly string[] | undefined;
  };
}

export async function addNusaCartAction(
  _prev: NusaCartActionState,
  formData: FormData,
): Promise<NusaCartActionState> {
  const parsed = AddToCartSchema.safeParse({
    productId: formData.get('productId'),
    quantity: formData.get('quantity'),
  });

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Validasi keranjang gagal.',
      fieldErrors: {
        quantity: parsed.error.flatten().fieldErrors.quantity,
      },
    };
  }

  const serverUnitPrice = await getServerProductPriceById(parsed.data.productId);
  if (serverUnitPrice === null) {
    return {
      status: 'error',
      message: 'Produk tidak ditemukan di katalog server.',
    };
  }

  const subtotalIdr = serverUnitPrice * parsed.data.quantity;
  return {
    status: 'success',
    message: `Ditambahkan ${parsed.data.quantity}x ${parsed.data.productId} — ${formatIdrInteger(subtotalIdr)}`,
    subtotalIdr,
  };
}
