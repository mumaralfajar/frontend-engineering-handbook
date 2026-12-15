// File: test/legacy-auth-audit.test.ts
import { describe, expect, it } from 'vitest';
import { auditLegacyNextAuth } from '../src/legacy-auth-audit';

describe('Latihan 4 — Jembatan Legacy Auth', () => {
  it('mendeteksi getInitialProps dan middleware legacy', () => {
    const out = auditLegacyNextAuth('Page.getInitialProps = ...; // middleware');
    expect(out.length).toBe(2);
  });
});
