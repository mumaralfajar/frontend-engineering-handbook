// File: test/pkce.test.ts
import { describe, expect, it } from 'vitest';
import { generatePkcePair } from '../src/pkce.js';

describe('Latihan 1 · PKCE S256 Pair', () => {
  it('menghasilkan codeVerifier dan codeChallenge base64url tanpa padding =', () => {
    const pair = generatePkcePair();
    expect(pair.codeVerifier.length).toBeGreaterThanOrEqual(43);
    expect(pair.codeChallenge).not.toMatch(/[+/=]/);
  });
});
