// File: src/pricing.ts
export interface OrderLine {
  readonly name: string;
  readonly unitPriceIdr: number;
  readonly qty: number;
}

export interface InvoiceOptions {
  readonly discountPercent?: number;
  readonly taxPercent?: number;
}

export interface InvoiceSummary {
  readonly subtotalIdr: number;
  readonly discountIdr: number;
  readonly taxIdr: number;
  readonly totalIdr: number;
}

export function calculateInvoiceSummary(
  lines: readonly OrderLine[],
  { discountPercent = 0, taxPercent = 11 }: InvoiceOptions = {},
): InvoiceSummary {
  if (!Number.isInteger(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    throw new RangeError('discountPercent wajib bilangan bulat 0..100.');
  }
  if (!Number.isInteger(taxPercent) || taxPercent < 0 || taxPercent > 30) {
    throw new RangeError('taxPercent wajib bilangan bulat 0..30.');
  }

  let subtotalIdr = 0;
  for (const line of lines) {
    if (!Number.isInteger(line.unitPriceIdr) || line.unitPriceIdr < 0) {
      throw new RangeError(`Harga ${line.name} wajib bilangan bulat >= 0.`);
    }
    if (!Number.isInteger(line.qty) || line.qty <= 0) {
      throw new RangeError(`Qty ${line.name} wajib bilangan bulat >= 1.`);
    }
    subtotalIdr += line.unitPriceIdr * line.qty;
  }

  const discountIdr = Math.round((subtotalIdr * discountPercent) / 100);
  const taxableIdr = subtotalIdr - discountIdr;
  const taxIdr = Math.round((taxableIdr * taxPercent) / 100);
  const totalIdr = taxableIdr + taxIdr;

  return { subtotalIdr, discountIdr, taxIdr, totalIdr };
}

export function formatRupiah(amountIdr: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amountIdr);
}
