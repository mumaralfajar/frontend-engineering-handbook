// File: test/pkce-challenge.test.ts
import { describe, expect, it } from 'vitest';
import { deriveS256Challenge, verifyOAuthState } from '../src/pkce-challenge.ts';

describe('Latihan 1 · PKCE S256 & verifikasi state', () => {
  it('menghasilkan challenge SHA-256 base64url sepanjang 43 karakter dan memvalidasi state', async () => {
    const challenge = await deriveS256Challenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk');
    expect(challenge).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
    expect(verifyOAuthState('state-antrerapi-01', 'state-antrerapi-01')).toBe(true);
    expect(verifyOAuthState('state-antrerapi-01', 'tampered')).toBe(false);
  });
});
