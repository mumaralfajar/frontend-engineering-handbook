// File: test/tsconfig-audit.test.ts
import { describe, expect, it } from 'vitest';
import { auditTsConfigStrictness } from '../src/tsconfig-audit';

describe('Latihan 1 — Validator Konfigurasi AOT', () => {
  it('meloloskan strict + strictTemplates dan menolak yang longgar', () => {
    expect(
      auditTsConfigStrictness({
        compilerOptions: { strict: true },
        angularCompilerOptions: { strictTemplates: true },
      })
    ).toBe(true);
    expect(
      auditTsConfigStrictness({ compilerOptions: { strict: true } })
    ).toBe(false);
  });
});
