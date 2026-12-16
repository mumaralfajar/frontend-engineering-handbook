// File: src/http-contract.ts
export interface TransferRequestContract {
  readonly idempotencyKey: string;
  readonly amountIdr: number;
}

export function verifyTransferHttpPayload(payload: unknown): boolean {
  if (typeof payload !== 'object' || payload === null) return false;
  const p = payload as Record<string, unknown>;
  return (
    typeof p['idempotencyKey'] === 'string' &&
    p['idempotencyKey'].trim().length > 0 &&
    typeof p['amountIdr'] === 'number' &&
    Number.isInteger(p['amountIdr']) &&
    p['amountIdr'] > 0
  );
}
