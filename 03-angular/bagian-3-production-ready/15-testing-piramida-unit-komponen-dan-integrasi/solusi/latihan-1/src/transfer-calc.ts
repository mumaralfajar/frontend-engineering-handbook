// File: src/transfer-calc.ts
export function calculateTransferTotalIdr(
  amountIdr: number,
  feeIdr: number
): number {
  if (!Number.isInteger(amountIdr) || !Number.isInteger(feeIdr)) {
    throw new Error('BR-02: Nominal dan biaya admin wajib integer Rupiah.');
  }
  if (amountIdr <= 0 || feeIdr < 0) {
    throw new Error('BR-02: Nominal harus positif dan biaya non-negatif.');
  }
  return amountIdr + feeIdr;
}
