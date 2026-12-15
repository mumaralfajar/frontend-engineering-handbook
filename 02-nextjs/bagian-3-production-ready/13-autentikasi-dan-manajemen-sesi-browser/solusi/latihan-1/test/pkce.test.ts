// File: test/pkce.test.ts
import { describe, expect, it } from 'vitest';
import { generatePkceChallenge } from '../src/pkce';

describe('Latihan 1 — PKCE S256', () => {
  it('menghasilkan verifier dan challenge base64url unik', () => {
    const a = generatePkceChallenge();
    const b = generatePkceChallenge();
    expect(a.method).toBe('S256');
    expect(a.verifier).not.toBe(a.challenge);
    expect(a.verifier).not.toBe(b.verifier);
  });
});
