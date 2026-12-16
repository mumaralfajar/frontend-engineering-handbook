// File: src/pkce.ts
import { createHash, randomBytes } from 'node:crypto';

export function toBase64Url(buf: Uint8Array): string {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export function generatePkcePair(): {
  readonly codeVerifier: string;
  readonly codeChallenge: string;
} {
  const codeVerifier = toBase64Url(randomBytes(32));
  const digest = createHash('sha256').update(codeVerifier).digest();
  return {
    codeVerifier,
    codeChallenge: toBase64Url(digest),
  };
}
