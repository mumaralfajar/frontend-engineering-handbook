// File: src/app/packages/shared-validation/cif-validator.ts
export function isValidFinCoreCif(raw: string): boolean {
  return /^CIF-\d{3,8}$/.test(raw.trim().toUpperCase());
}
