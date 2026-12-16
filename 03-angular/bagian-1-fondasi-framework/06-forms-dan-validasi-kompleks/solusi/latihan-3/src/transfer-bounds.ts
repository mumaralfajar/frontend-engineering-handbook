// File: src/transfer-bounds.ts

export function validateTransferBounds(
  amount: number,
  minIdr = 10_000,
  maxIdr = 50_000_000
): boolean {
  return Number.isInteger(amount) && amount >= minIdr && amount <= maxIdr;
}
