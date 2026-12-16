// File: src/app/libs/shared/util/rupiah.util.ts
export function formatRupiahBr02(amountIdr: number): string {
  if (!Number.isInteger(amountIdr) || amountIdr < 0) {
    throw new Error('BR-02: Nominal wajib bilangan bulat Rupiah non-negatif.');
  }
  return `Rp ${amountIdr.toLocaleString('id-ID')}`;
}
