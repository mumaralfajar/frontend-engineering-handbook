// File: test/proxy-header.test.ts
import { describe, expect, it } from 'vitest';
import { resolveRegionHeader } from '../src/proxy-header.ts';

describe('Latihan 2 — Penentuan Header di proxy.ts', () => {
  it('memilih EN untuk header bahasa Inggris dan fallback ke ID', () => {
    expect(resolveRegionHeader('en-US,en;q=0.9')).toBe('EN');
    expect(resolveRegionHeader('id-ID')).toBe('ID');
    expect(resolveRegionHeader(null)).toBe('ID');
  });
});
