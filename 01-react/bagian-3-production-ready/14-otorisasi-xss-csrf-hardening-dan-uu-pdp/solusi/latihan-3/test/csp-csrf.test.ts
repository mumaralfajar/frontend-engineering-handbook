// File: test/csp-csrf.test.ts
import { describe, expect, it } from 'vitest';
import { attachCsrfHeader, buildCspDirective } from '../src/csp-csrf.ts';

describe('Latihan 3 · CSP & CSRF', () => {
  it('menyusun direktif CSP Level 3 dengan Trusted Types dan header X-CSRF-Token', () => {
    const csp = buildCspDirective('n-123', 'https://api.antrerapi.test');
    expect(csp).toContain("'nonce-n-123'");
    expect(csp).toContain("require-trusted-types-for 'script'");

    expect(attachCsrfHeader({ 'Content-Type': 'application/json' }, 'tok-1')).toEqual({
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'tok-1',
    });
  });
});
