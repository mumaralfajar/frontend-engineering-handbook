// File: test/pricing.test.ts
import { describe, expect, it } from 'vitest';
import { calculateInvoiceSummary, formatRupiah } from '../src/pricing.ts';

describe('calculateInvoiceSummary & formatRupiah', () => {
  it('menghitung diskon, PPN 11%, dan total Rupiah bulat tanpa floating-point error', () => {
    const summary = calculateInvoiceSummary(
      [
        { name: 'Konsultasi Umum', unitPriceIdr: 150_000, qty: 1 },
        { name: 'Paket Vitamin', unitPriceIdr: 50_000, qty: 2 },
      ],
      { discountPercent: 10, taxPercent: 11 },
    );

    expect(summary).toEqual({
      subtotalIdr: 250_000,
      discountIdr: 25_000,
      taxIdr: 24_750,
      totalIdr: 249_750,
    });
    expect(formatRupiah(summary.totalIdr)).toContain('249.750');
  });

  it('menolak harga float atau persentase di luar rentang valid', () => {
    expect(() =>
      calculateInvoiceSummary([{ name: 'Pecahan', unitPriceIdr: 100.5, qty: 1 }]),
    ).toThrow(RangeError);
    expect(() => calculateInvoiceSummary([], { discountPercent: 150 })).toThrow(RangeError);
  });
});
