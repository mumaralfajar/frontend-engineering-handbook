// File: test/status-badge.test.ts
import { describe, expect, it } from 'vitest';
import { resolveStatusBadge } from '../src/status-badge';

describe('Latihan 2 — Penentu Label Status', () => {
  it('memetakan status ke label UI', () => {
    expect(resolveStatusBadge('ACTIVE')).toBe('Aktif');
    expect(resolveStatusBadge('FROZEN')).toBe('Terblokir');
    expect(resolveStatusBadge('PENDING')).toBe('Menunggu');
  });
});
