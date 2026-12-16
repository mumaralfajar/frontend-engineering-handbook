// File: test/csp-header.test.ts
import { describe, expect, it } from 'vitest';
import { buildStrictCspHeader } from '../src/csp-header.js';

describe('Latihan 2 · CSP & Trusted Types Header', () => {
  it('menyertakan nonce dan require-trusted-types-for script', () => {
    const header = buildStrictCspHeader('abc123');
    expect(header).toContain("'nonce-abc123'");
    expect(header).toContain("require-trusted-types-for 'script'");
    expect(header).not.toContain('unsafe-inline');
  });
});
