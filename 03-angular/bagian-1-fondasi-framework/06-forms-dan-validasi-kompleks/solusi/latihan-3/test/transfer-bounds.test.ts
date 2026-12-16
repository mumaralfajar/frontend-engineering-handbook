// File: test/transfer-bounds.test.ts
import { describe, expect, it } from 'vitest';
import { validateTransferBounds } from '../src/transfer-bounds';

describe('Latihan 3 — Validasi Batas Skema Signal Form', () => {
  it('hanya meloloskan integer di dalam rentang minIdr..maxIdr', () => {
    expect(validateTransferBounds(250000)).toBe(true);
    expect(validateTransferBounds(5000)).toBe(false);
    expect(validateTransferBounds(10000.5)).toBe(false);
  });
});
