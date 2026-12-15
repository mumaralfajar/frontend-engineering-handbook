// File: test/navigation-mock-helper.test.ts
import { describe, expect, it, vi } from 'vitest';
import { navigateToProduct } from '../src/navigation-mock-helper';

describe('Latihan 4 — Mock App Router Vitest', () => {
  it('memanggil router.push dengan URL produk target', () => {
    const push = vi.fn();
    const refresh = vi.fn();
    navigateToProduct({ push, refresh }, 'kopi-arabika-gayo');
    expect(push).toHaveBeenCalledWith('/products/kopi-arabika-gayo');
  });
});
