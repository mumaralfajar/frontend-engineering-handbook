// File: test/timezone-format.test.ts
import { describe, expect, it } from 'vitest';
import { formatZonedDateTime } from '../src/timezone-format';

describe('Latihan 3 — Pemformat Zona Waktu WIB/WITA/WIT', () => {
  it('menghasilkan jam WIB, WITA, dan WIT yang akurat dari UTC', () => {
    expect(formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WIB')).toContain('10.00 WIB');
    expect(formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WITA')).toContain('11.00 WITA');
    expect(formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WIT')).toContain('12.00 WIT');
  });
});
