// File: src/pkce-oauth.ts
import { createHash, timingSafeEqual } from 'node:crypto';

export type AuthTokenStorageMode =
  | 'localStorage'
  | 'sessionStorage'
  | 'in-memory-plus-httponly-refresh'
  | 'bff-httponly-cookie';

export interface PkcePair {
  readonly codeVerifier: string;
  readonly codeChallenge: string;
  readonly codeChallengeMethod: 'S256';
  readonly state: string;
}

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url');
}

export async function computeCodeChallengeS256(codeVerifier: string): Promise<string> {
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(codeVerifier)) {
    throw new RangeError(
      'RFC 7636 mewajibkan code_verifier 43..128 karakter unreserved [A-Za-z0-9-._~].',
    );
  }
  const encoded = new TextEncoder().encode(codeVerifier);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return toBase64Url(new Uint8Array(digest));
}

export async function generatePkcePair(): Promise<PkcePair> {
  const verifierBytes = new Uint8Array(32);
  const stateBytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(verifierBytes);
  globalThis.crypto.getRandomValues(stateBytes);

  const codeVerifier = toBase64Url(verifierBytes);
  const codeChallenge = await computeCodeChallengeS256(codeVerifier);
  const state = toBase64Url(stateBytes);

  return {
    codeVerifier,
    codeChallenge,
    codeChallengeMethod: 'S256',
    state,
  };
}

export async function verifyPkceChallenge(
  codeVerifier: string,
  expectedChallenge: string,
): Promise<boolean> {
  const actualChallenge = await computeCodeChallengeS256(codeVerifier);
  const actualHash = createHash('sha256').update(actualChallenge).digest();
  const expectedHash = createHash('sha256').update(expectedChallenge).digest();
  return timingSafeEqual(actualHash, expectedHash);
}

export function buildAuthorizationUrl({
  authorizeEndpoint,
  clientId,
  redirectUri,
  scope,
  codeChallenge,
  state,
}: {
  readonly authorizeEndpoint: string;
  readonly clientId: string;
  readonly redirectUri: string;
  readonly scope: string;
  readonly codeChallenge: string;
  readonly state: string;
}): string {
  const url = new URL(authorizeEndpoint);
  if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
    throw new Error('OAuth Authorization Endpoint wajib memakai HTTPS pada non-localhost.');
  }
  const callbackUrl = new URL(redirectUri);
  if (
    callbackUrl.protocol !== 'https:' &&
    callbackUrl.hostname !== 'localhost' &&
    callbackUrl.hostname !== '127.0.0.1'
  ) {
    throw new Error('redirect_uri OAuth wajib memakai HTTPS pada non-localhost.');
  }
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', scope);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('state', state);
  return url.toString();
}

export function evaluateAuthStorageChoice(mode: AuthTokenStorageMode): {
  readonly allowed: boolean;
  readonly summary: string;
} {
  switch (mode) {
    case 'localStorage':
    case 'sessionStorage':
      return {
        allowed: false,
        summary: 'Ditolak: script XSS apa pun di halaman dapat membaca token langsung dari Web Storage.',
      };
    case 'in-memory-plus-httponly-refresh':
      return {
        allowed: true,
        summary: 'Layak untuk SPA tanpa BFF penuh: access token hidup di closure memori, refresh token dikunci di cookie HttpOnly.',
      };
    case 'bff-httponly-cookie':
      return {
        allowed: true,
        summary: 'Paling aman: seluruh OAuth token tersimpan di server BFF sementara browser hanya memegang cookie sesi HttpOnly SameSite.',
      };
  }
}
