// File: test/plural-loader.test.ts
import { describe, expect, it, vi } from 'vitest';
import { formatSlotCount, loadLocaleChunk } from '../src/plural-loader.ts';

describe('Latihan 3 — Lazy Namespace Loader & PluralRules', () => {
  it('membedakan bentuk singular dan plural bahasa Inggris via Intl.PluralRules', () => {
    expect(formatSlotCount('en', 1)).toBe('1 slot available');
    expect(formatSlotCount('en', 4)).toBe('4 slots available');
    expect(formatSlotCount('id', 4)).toBe('4 slot tersedia');
  });

  it('hanya memanggil loader untuk bahasa yang dipilih', async () => {
    const idLoader = vi.fn(async () => ({ ok: 'Ya' }));
    const enLoader = vi.fn(async () => ({ ok: 'Yes' }));

    const dict = await loadLocaleChunk('id', { id: idLoader, en: enLoader });
    expect(dict.ok).toBe('Ya');
    expect(idLoader).toHaveBeenCalledTimes(1);
    expect(enLoader).not.toHaveBeenCalled();
  });
});
