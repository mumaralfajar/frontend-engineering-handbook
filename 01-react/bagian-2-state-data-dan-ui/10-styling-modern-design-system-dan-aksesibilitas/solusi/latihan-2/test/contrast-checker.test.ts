// File: test/contrast-checker.test.ts
import { describe, expect, it } from 'vitest';
import { contrastRatio, meetsWcagAaNormalText } from '../src/contrast-checker.ts';

describe('Latihan 2 · meetsWcagAaNormalText', () => {
  it('meluluskan kontras #0f172a di atas #f8fafc, mendukung #RGB, dan menolak hex tidak valid', () => {
    expect(contrastRatio('#0f172a', '#f8fafc')).toBeGreaterThan(15);
    expect(meetsWcagAaNormalText('#0f172a', '#fff')).toBe(true);
    expect(meetsWcagAaNormalText('#cbd5e1', '#ffffff')).toBe(false);
    expect(() => contrastRatio('#zzz', '#ffffff')).toThrow(/tidak valid/);
  });
});
