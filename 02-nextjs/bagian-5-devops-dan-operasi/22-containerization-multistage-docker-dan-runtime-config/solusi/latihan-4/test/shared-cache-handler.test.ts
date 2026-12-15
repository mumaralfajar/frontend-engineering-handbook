// File: test/shared-cache-handler.test.ts
import { describe, expect, it } from 'vitest';
import { SharedCacheHandler } from '../src/shared-cache-handler';

describe('Latihan 4 — Adapter Cache Handler Multi-Replika', () => {
  it('menyimpan, membaca, dan menginvalidasi entry berdasarkan tag', async () => {
    const handler = new SharedCacheHandler();
    await handler.set('/produk/a', { nama: 'Kopi Gayo' }, ['produk', 'home']);
    await handler.set('/tentang', { title: 'Tentang' }, ['static']);

    expect((await handler.get('/produk/a'))?.value).toEqual({
      nama: 'Kopi Gayo',
    });

    const cleared = await handler.revalidateTag('produk');
    expect(cleared).toBe(1);
    expect(await handler.get('/produk/a')).toBeNull();
    expect(await handler.get('/tentang')).not.toBeNull();
  });
});
