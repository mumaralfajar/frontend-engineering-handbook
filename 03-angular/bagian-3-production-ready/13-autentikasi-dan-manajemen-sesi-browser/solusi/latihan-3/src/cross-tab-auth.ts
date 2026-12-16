// File: src/cross-tab-auth.ts
export type CrossTabAuthEvent =
  | { readonly type: 'LOGOUT'; readonly issuedAt: number }
  | { readonly type: 'SESSION_REFRESHED'; readonly issuedAt: number };

export function parseCrossTabAuthMessage(
  raw: unknown
): CrossTabAuthEvent | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj['issuedAt'] !== 'number') return null;
  if (obj['type'] === 'LOGOUT' || obj['type'] === 'SESSION_REFRESHED') {
    return { type: obj['type'], issuedAt: obj['issuedAt'] };
  }
  return null;
}
