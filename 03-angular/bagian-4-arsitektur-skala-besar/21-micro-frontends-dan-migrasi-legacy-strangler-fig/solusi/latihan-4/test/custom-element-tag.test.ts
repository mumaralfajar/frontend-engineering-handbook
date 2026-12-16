// File: test/custom-element-tag.test.ts
import { describe, expect, it } from 'vitest';
import { isValidCustomElementTag } from '../src/custom-element-tag.js';

describe('Latihan 4 · Custom Element Tag', () => {
  it('menerima kebab-case berawalan huruf kecil dengan tanda hubung', () => {
    expect(isValidCustomElementTag('fc-cif-quick-card')).toBe(true);
    expect(isValidCustomElementTag('cifcard')).toBe(false);
    expect(isValidCustomElementTag('Fc-Card')).toBe(false);
  });
});
