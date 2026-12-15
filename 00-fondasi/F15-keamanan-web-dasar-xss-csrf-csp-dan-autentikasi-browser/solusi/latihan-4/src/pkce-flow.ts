// File: src/pkce-flow.ts
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export interface AuthCodeRecord {
  readonly code: string;
  readonly clientId: string;
  readonly codeChallenge: string;
  consumed: boolean;
}

export async function sha256Base64Url(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Buffer.from(new Uint8Array(digest)).toString('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const digestA = createHash('sha256').update(a).digest();
  const digestB = createHash('sha256').update(b).digest();
  return timingSafeEqual(digestA, digestB);
}

export function createAuthorizationServer() {
  const issuedCodes = new Map<string, AuthCodeRecord>();

  return {
    issueAuthorizationCode({
      clientId,
      codeChallenge,
      codeChallengeMethod,
      state,
    }: {
      readonly clientId: string;
      readonly codeChallenge: string;
      readonly codeChallengeMethod: string;
      readonly state: string;
    }): { readonly code: string; readonly state: string } {
      if (codeChallengeMethod !== 'S256') {
        throw new Error('Hanya code_challenge_method S256 yang diizinkan.');
      }
      if (state.length < 16) {
        throw new RangeError('Parameter state anti-CSRF minimal 16 karakter.');
      }
      const code = randomBytes(24).toString('base64url');
      issuedCodes.set(code, {
        code,
        clientId,
        codeChallenge,
        consumed: false,
      });
      return { code, state };
    },

    async exchangeCodeForSession({
      clientId,
      code,
      returnedState,
      storedState,
      codeVerifier,
    }: {
      readonly clientId: string;
      readonly code: string;
      readonly returnedState: string;
      readonly storedState: string;
      readonly codeVerifier: string;
    }): Promise<{ readonly sessionCookie: string }> {
      if (!safeEqual(returnedState, storedState)) {
        throw new Error('Login CSRF terdeteksi: state callback tidak cocok dengan session client.');
      }
      if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(codeVerifier)) {
        throw new RangeError('Format code_verifier tidak memenuhi RFC 7636.');
      }

      const record = issuedCodes.get(code);
      if (record === undefined || record.clientId !== clientId) {
        throw new Error('Authorization code tidak valid.');
      }
      if (record.consumed) {
        throw new Error('Authorization code sudah pernah ditukar (replay ditolak).');
      }
      record.consumed = true;

      const computedChallenge = await sha256Base64Url(codeVerifier);
      if (!safeEqual(computedChallenge, record.codeChallenge)) {
        throw new Error('Verifikasi PKCE S256 gagal: code_verifier tidak cocok.');
      }

      const sessionToken = randomBytes(24).toString('base64url');
      return {
        sessionCookie: `bff_sid=${sessionToken}; Path=/; Max-Age=3600; HttpOnly; Secure; SameSite=Lax`,
      };
    },
  };
}
