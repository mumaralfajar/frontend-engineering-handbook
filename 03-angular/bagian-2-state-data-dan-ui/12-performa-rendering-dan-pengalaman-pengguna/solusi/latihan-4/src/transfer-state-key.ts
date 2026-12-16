// File: src/transfer-state-key.ts
export function createSafeTransferKey(scope: string, entityId: string): string {
  if (/\b\d{16}\b/.test(entityId)) {
    throw new Error('BR-04: Dilarang menyematkan NIK 16 digit ke TransferState key.');
  }
  return `fincore:${scope.trim().toLowerCase()}:${entityId.trim().toUpperCase()}`;
}
