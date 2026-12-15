// File: test/facade-result.test.ts
import { describe, expect, it } from 'vitest';
import { wrapFacadeAction } from '../src/facade-result';

describe('Latihan 3 — Facade Discriminated Result', () => {
  it('mengembalikan ok:true atau ok:false secara konsisten', () => {
    expect(wrapFacadeAction(() => 85000)).toEqual({ ok: true, data: 85000 });
    expect(
      wrapFacadeAction(() => {
        throw new Error('Stok habis');
      }),
    ).toEqual({ ok: false, error: 'Stok habis' });
  });
});
