// File: test/catalog-tool.test.ts
import { describe, expect, it } from 'vitest';
import { searchCatalogTool } from '../src/catalog-tool';

describe('Latihan 2 — Kontrak Server Tool MCP Katalog', () => {
  it('mengembalikan produk terverifikasi sesuai query dan limit', () => {
    const res = searchCatalogTool('kopi', 1);
    expect(res).toHaveLength(1);
    expect(res[0]?.name).toBe('Kopi Gayo');
  });
});
