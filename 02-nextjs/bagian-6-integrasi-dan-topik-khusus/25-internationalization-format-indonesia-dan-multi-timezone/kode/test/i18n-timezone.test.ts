// File: test/i18n-timezone.test.ts
import { describe, expect, it } from 'vitest';
import {
  buildHreflangAlternates,
  detectPreferredLocale,
  formatIdr,
  formatZonedDateTime,
  getMessages,
  pickClientMessages,
} from '../src/lib/i18n';

describe('Modul 25 — i18n, Format Indonesia & Multi-Timezone', () => {
  it('mendeteksi locale dari cookie sebelum Accept-Language dan fallback ke id', () => {
    expect(detectPreferredLocale('en', 'id-ID')).toBe('en');
    expect(detectPreferredLocale(undefined, 'en-US,en;q=0.9')).toBe('en');
    expect(detectPreferredLocale(undefined, 'id-ID')).toBe('id');
  });

  it('memisahkan kamus client minimal dari kamus penuh server', () => {
    const full = getMessages('id');
    const subset = pickClientMessages(full, ['nav.home', 'nav.cart']);
    expect(Object.keys(subset)).toEqual(['nav.home', 'nav.cart']);
    expect(subset['server.legalNote']).toBeUndefined();
  });

  it('memformat Rupiah dan waktu WIB/WITA/WIT secara deterministik dari UTC', () => {
    expect(formatIdr(125000, 'id')).toContain('125.000');
    const wib = formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WIB');
    const wita = formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WITA');
    const wit = formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WIT');
    expect(wib).toContain('10.00 WIB');
    expect(wita).toContain('11.00 WITA');
    expect(wit).toContain('12.00 WIT');
  });

  it('menghasilkan alternates hreflang untuk id-ID, en-US, dan x-default', () => {
    const alt = buildHreflangAlternates('https://nusamarket.test', '/products');
    expect(alt.languages['id-ID']).toBe('https://nusamarket.test/id/products');
    expect(alt.languages['en-US']).toBe('https://nusamarket.test/en/products');
    expect(alt.languages['x-default']).toBe('https://nusamarket.test/id/products');
  });
});
