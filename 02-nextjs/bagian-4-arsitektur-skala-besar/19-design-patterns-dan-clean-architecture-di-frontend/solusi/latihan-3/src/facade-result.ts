// File: src/facade-result.ts
export type ActionOutcome<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: string };

export function wrapFacadeAction<T>(fn: () => T): ActionOutcome<T> {
  try {
    return { ok: true, data: fn() };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Gagal' };
  }
}
