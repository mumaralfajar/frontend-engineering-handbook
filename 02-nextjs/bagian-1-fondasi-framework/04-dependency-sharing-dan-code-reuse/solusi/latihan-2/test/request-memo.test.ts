// File: test/request-memo.test.ts
import { describe, expect, it, vi } from 'vitest';
import { createPerRequestMemo } from '../src/request-memo.ts';

describe('Latihan 2 — Deduplikasi Query Per HTTP Request (React cache)', () => {
  it('hanya mengeksekusi loader satu kali untuk kunci yang sama dalam satu request', async () => {
    const dbCall = vi.fn(async (id: string) => ({ id }));
    const getProduct = createPerRequestMemo(dbCall);

    const [a, b] = await Promise.all([getProduct('NM-1'), getProduct('NM-1')]);
    expect(a).toEqual(b);
    expect(dbCall).toHaveBeenCalledTimes(1);
  });
});
