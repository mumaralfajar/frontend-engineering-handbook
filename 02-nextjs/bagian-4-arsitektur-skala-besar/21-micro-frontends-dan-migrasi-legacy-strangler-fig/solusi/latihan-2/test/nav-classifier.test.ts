// File: test/nav-classifier.test.ts
import { describe, expect, it } from 'vitest';
import { pickLinkTag } from '../src/nav-classifier';

describe('Latihan 2 — Soft vs Hard Navigation', () => {
  it('memilih Link untuk zone sama dan a untuk zone berbeda', () => {
    expect(pickLinkTag('storefront', 'storefront')).toBe('Link');
    expect(pickLinkTag('storefront', 'editorial')).toBe('a');
  });
});
