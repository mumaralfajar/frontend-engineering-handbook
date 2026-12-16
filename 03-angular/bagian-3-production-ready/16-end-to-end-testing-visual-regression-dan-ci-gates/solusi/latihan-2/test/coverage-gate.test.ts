// File: test/coverage-gate.test.ts
import { describe, expect, it } from 'vitest';
import { evaluateCoverageGate } from '../src/coverage-gate.js';

describe('Latihan 2 · Coverage Gate', () => {
  it('menolak PR jika coverage baris atau cabang di bawah ambang', () => {
    expect(evaluateCoverageGate(85, 80)).toBe(true);
    expect(evaluateCoverageGate(78, 82)).toBe(false);
    expect(evaluateCoverageGate(90, 70)).toBe(false);
  });
});
