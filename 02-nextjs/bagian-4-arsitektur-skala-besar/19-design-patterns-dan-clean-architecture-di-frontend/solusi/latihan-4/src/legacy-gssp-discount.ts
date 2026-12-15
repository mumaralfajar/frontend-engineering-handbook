// File: src/legacy-gssp-discount.ts
export function applyMemberDiscountIdr(priceIdr: number, isMember: boolean): number {
  if (!isMember) return priceIdr;
  return Math.floor(priceIdr * 0.9);
}
