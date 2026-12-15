// File: test/effect-fetch-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { loadInitialCatalogServerFirst } from '../src/effect-fetch-bridge.ts';

describe('Latihan 4 — Migrasi useEffect Fetch SPA ke Server-First', () => {
  it('mengambil data awal sebelum HTML dikirim ke browser', async () => {
    const data = await loadInitialCatalogServerFirst(async () => ['Kopi Gayo']);
    expect(data).toEqual(['Kopi Gayo']);
  });
});
