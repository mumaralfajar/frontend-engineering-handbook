// File: src/app/actions.ts
'use server';

import { z } from 'zod';

const SERVER_CATALOG_PRICES: Readonly<Record<string, number>> = {
  'NM-101': 85000,
  'NM-102': 420000,
};

const AddCartSchema = z.object({
  productId: z.string().min(1, 'Produk wajib dipilih.'),
  quantity: z.coerce
    .number()
    .int('Jumlah harus bilangan bulat.')
    .min(1, 'Minimal pembelian 1 unit.')
    .max(20, 'Maksimal pembelian 20 unit.'),
});

export interface CartActionState {
  readonly status: 'idle' | 'success' | 'error';
  readonly message: string;
  readonly fieldErrors?: {
    readonly productId?: readonly string[] | undefined;
    readonly quantity?: readonly string[] | undefined;
  };
  readonly subtotalIdr?: number;
}

export async function addToCartAction(
  _prevState: CartActionState,
  formData: FormData,
): Promise<CartActionState> {
  const parsed = AddCartSchema.safeParse({
    productId: formData.get('productId'),
    quantity: formData.get('quantity'),
  });

  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return {
      status: 'error',
      message: 'Periksa kembali input keranjang Anda.',
      fieldErrors: {
        productId: flattened.productId,
        quantity: flattened.quantity,
      },
    };
  }

  const unitPrice = SERVER_CATALOG_PRICES[parsed.data.productId];
  if (unitPrice === undefined) {
    return {
      status: 'error',
      message: 'Produk tidak ditemukan di katalog server.',
    };
  }

  const subtotalIdr = unitPrice * parsed.data.quantity;
  return {
    status: 'success',
    message: `Berhasil menambahkan ${parsed.data.quantity}x ${parsed.data.productId} (Rp ${subtotalIdr.toLocaleString('id-ID')}).`,
    subtotalIdr,
  };
}
