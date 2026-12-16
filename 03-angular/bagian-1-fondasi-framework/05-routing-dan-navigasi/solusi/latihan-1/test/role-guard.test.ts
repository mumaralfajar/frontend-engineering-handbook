// File: test/role-guard.test.ts
import { describe, expect, it } from 'vitest';
import { canMatchRole } from '../src/role-guard';

describe('Latihan 1 — Functional Guard Role', () => {
  it('mengizinkan hanya bila role cocok', () => {
    expect(canMatchRole('TELLER_MAKER', 'TELLER_MAKER')).toBe(true);
    expect(canMatchRole('TELLER_MAKER', 'AUDITOR_READONLY')).toBe(false);
  });
});
