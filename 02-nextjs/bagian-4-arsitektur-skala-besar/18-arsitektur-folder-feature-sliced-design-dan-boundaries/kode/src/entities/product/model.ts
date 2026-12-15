// File: src/entities/product/model.ts
export interface ProductEntity {
  readonly id: string;
  readonly name: string;
  readonly category: 'kopi' | 'kriya' | 'kuliner';
  readonly priceIdr: number;
}

export function formatIdr(amount: number): string {
  if (!Number.isInteger(amount)) {
    throw new RangeError('Nominal IDR wajib integer (BR-02).');
  }
  return `Rp ${amount.toLocaleString('id-ID')}`;
}
