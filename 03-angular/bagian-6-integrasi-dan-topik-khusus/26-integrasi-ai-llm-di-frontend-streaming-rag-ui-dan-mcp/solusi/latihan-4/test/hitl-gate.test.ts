// File: test/hitl-gate.test.ts
import { describe, expect, it } from 'vitest';
import { evaluateHumanInTheLoopGate } from '../src/hitl-gate';

describe('M26 Latihan 4 · Gerbang Human-in-the-Loop', () => {
  it('menolak PII 16 digit dan reviewer kosong, menyetujui aksi valid', () => {
    expect(
      evaluateHumanInTheLoopGate({
        summary: 'Reset PIN NIK 3275012345678901',
        reviewerId: 'CHK-01',
      }).allowed
    ).toBe(false);
    expect(
      evaluateHumanInTheLoopGate({ summary: 'Reset PIN CIF-01', reviewerId: '' })
        .allowed
    ).toBe(false);
    expect(
      evaluateHumanInTheLoopGate({
        summary: 'Reset PIN CIF-01',
        reviewerId: 'CHK-01',
      }).allowed
    ).toBe(true);
  });
});
