// File: test/locale-detector.test.ts
import { describe, expect, it } from 'vitest';
import { detectPreferredLocale } from '../src/locale-detector';

describe('Latihan 1 — Detektor Locale', () => {
  it('memprioritaskan cookie sebelum Accept-Language dan fallback ke id', () => {
    expect(detectPreferredLocale('en', 'id-ID')).toBe('en');
    expect(detectPreferredLocale(undefined, 'en-GB,en;q=0.9')).toBe('en');
    expect(detectPreferredLocale('fr', 'ja-JP')).toBe('id');
  });
});
