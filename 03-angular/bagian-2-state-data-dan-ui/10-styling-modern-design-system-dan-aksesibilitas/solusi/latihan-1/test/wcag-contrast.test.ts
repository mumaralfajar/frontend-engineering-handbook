// File: test/wcag-contrast.test.ts
import { describe, expect, it } from 'vitest';
import { contrastRatio, isWcagAaContrast } from '../src/wcag-contrast.js';

describe('Latihan 1 · WCAG 2.2 AA Contrast', () => {
  it('memvalidasi kontras token primer FinCore vs putih', () => {
    expect(contrastRatio('#0b4f6c', '#ffffff')).toBeGreaterThan(8);
    expect(isWcagAaContrast('#0b4f6c', '#ffffff')).toBe(true);
    expect(isWcagAaContrast('#94a3b8', '#ffffff')).toBe(false);
  });
});
