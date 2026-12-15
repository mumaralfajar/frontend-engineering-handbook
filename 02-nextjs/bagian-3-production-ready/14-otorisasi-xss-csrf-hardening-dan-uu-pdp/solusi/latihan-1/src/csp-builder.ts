// File: src/csp-builder.ts
export function buildStrictNonceCsp(nonce: string): string {
  if (!nonce.trim()) throw new Error('Nonce wajib diisi.');
  return `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'; object-src 'none'; frame-ancestors 'none'`;
}
