// File: src/idempotency-cors.ts
import { createHash } from 'node:crypto';

export type IdempotencyOutcome =
  | { readonly kind: 'executed'; readonly status: 201; readonly body: string }
  | { readonly kind: 'replayed'; readonly status: 201; readonly body: string }
  | { readonly kind: 'conflict'; readonly status: 409; readonly error: string };

export function createIdempotencyStore() {
  const entries = new Map<string, { readonly hash: string; readonly body: string }>();

  return {
    execute(key: string, payloadJson: string, handler: () => string): IdempotencyOutcome {
      const cleanedKey = key.trim();
      if (cleanedKey.length === 0) {
        throw new RangeError('Idempotency-Key tidak boleh kosong.');
      }
      const hash = createHash('sha256').update(payloadJson).digest('hex');
      const prev = entries.get(cleanedKey);
      if (prev !== undefined) {
        if (prev.hash !== hash) {
          return {
            kind: 'conflict',
            status: 409,
            error: 'Idempotency-Key dipakai ulang dengan isi body yang berbeda.',
          };
        }
        return { kind: 'replayed', status: 201, body: prev.body };
      }

      const body = handler();
      entries.set(cleanedKey, { hash, body });
      return { kind: 'executed', status: 201, body };
    },
  };
}

export function buildSafeCorsHeaders({
  requestOrigin,
  allowedOrigins,
  allowCredentials = false,
}: {
  readonly requestOrigin: string | undefined;
  readonly allowedOrigins: readonly string[];
  readonly allowCredentials?: boolean;
}): Readonly<Record<string, string>> {
  if (allowedOrigins.includes('*') && allowCredentials) {
    throw new Error('Konfigurasi CORS ilegal: wildcard "*" tidak boleh digabung Access-Control-Allow-Credentials.');
  }

  const headers: Record<string, string> = { Vary: 'Origin' };
  if (allowedOrigins.includes('*')) {
    headers['Access-Control-Allow-Origin'] = '*';
  } else if (requestOrigin !== undefined && allowedOrigins.includes(requestOrigin)) {
    headers['Access-Control-Allow-Origin'] = requestOrigin;
    if (allowCredentials) {
      headers['Access-Control-Allow-Credentials'] = 'true';
    }
  }
  return headers;
}
