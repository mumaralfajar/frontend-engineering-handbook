// File: src/abac-pdp.ts
export function canReadInvoice(actor: { id: string; role: string }, ownerId: string): boolean {
  return actor.role === 'MERCHANT_ADMIN' || actor.id === ownerId;
}

export function maskCustomerNik(nik: string): string {
  return nik.length <= 4 ? '****' : `${'*'.repeat(nik.length - 4)}${nik.slice(-4)}`;
}
