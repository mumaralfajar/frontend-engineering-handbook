// File: test/route-conflict.test.ts
import { describe, expect, it } from 'vitest';
import { auditPagesToAppRoute } from '../src/route-conflict';

describe('Latihan 1 — Audit Konflik Rute pages vs app', () => {
  it('melaporkan konflik saat path sama ada di pages dan app', () => {
    expect(auditPagesToAppRoute(['/promo'], ['/products']).ok).toBe(true);
    expect(auditPagesToAppRoute(['/products'], ['/products']).conflicts).toEqual([
      '/products',
    ]);
  });
});
