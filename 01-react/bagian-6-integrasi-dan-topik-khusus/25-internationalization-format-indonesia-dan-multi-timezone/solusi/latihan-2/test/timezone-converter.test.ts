// File: test/timezone-converter.test.ts
import { describe, expect, it } from 'vitest';
import { formatSlotWibWitaWit } from '../src/timezone-converter.ts';

describe('Latihan 2 — Konverter Deterministik WIB/WITA/WIT', () => {
  it('mengonversi timestamp UTC ke tiga zona waktu Indonesia tanpa bergantung timezone OS', () => {
    const utc = '2026-12-16T02:30:00.000Z';
    expect(formatSlotWibWitaWit(utc, 'Asia/Jakarta')).toBe('09.30 WIB');
    expect(formatSlotWibWitaWit(utc, 'Asia/Makassar')).toBe('10.30 WITA');
    expect(formatSlotWibWitaWit(utc, 'Asia/Jayapura')).toBe('11.30 WIT');
  });
});
