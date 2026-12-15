// File: test/legacy-csp-audit.test.ts
import { describe, expect, it } from 'vitest';
import { auditStaticCspHeader } from '../src/legacy-csp-audit';

describe('Latihan 4 — Auditor CSP Nginx Legacy', () => {
  it('mendeteksi unsafe-inline dan unsafe-eval', () => {
    const out = auditStaticCspHeader("script-src 'self' 'unsafe-inline' 'unsafe-eval'");
    expect(out.length).toBe(2);
  });
});
