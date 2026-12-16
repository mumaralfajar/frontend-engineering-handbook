// File: src/cross-field.ts

export function validateDifferentAccounts(
  sourceAccount: string,
  targetAccount: string
): { sameAccount: true } | null {
  return sourceAccount.trim() === targetAccount.trim()
    ? { sameAccount: true }
    : null;
}
