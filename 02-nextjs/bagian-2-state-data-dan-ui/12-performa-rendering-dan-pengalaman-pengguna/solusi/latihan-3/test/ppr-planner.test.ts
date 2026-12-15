// File: test/ppr-planner.test.ts
import { describe, expect, it } from 'vitest';
import { classifyPprSection } from '../src/ppr-planner';

describe('Latihan 3 — Perencana PPR', () => {
  it('menempatkan shell publik di use cache dan stok/keranjang di Suspense', () => {
    expect(classifyPprSection('hero-banner')).toBe('cached-shell');
    expect(classifyPprSection('live-stock')).toBe('suspense-hole');
  });
});
