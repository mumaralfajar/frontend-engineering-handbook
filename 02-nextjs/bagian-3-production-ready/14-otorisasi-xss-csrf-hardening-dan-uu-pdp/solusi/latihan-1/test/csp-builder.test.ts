// File: test/csp-builder.test.ts
import { describe, expect, it } from 'vitest';
import { buildStrictNonceCsp } from '../src/csp-builder';

describe('Latihan 1 — Strict CSP Nonce', () => {
  it('menyisipkan nonce dan bebas unsafe-inline', () => {
    const csp = buildStrictNonceCsp('abc123');
    expect(csp).toContain("'nonce-abc123'");
    expect(csp).not.toContain('unsafe-inline');
  });
});
