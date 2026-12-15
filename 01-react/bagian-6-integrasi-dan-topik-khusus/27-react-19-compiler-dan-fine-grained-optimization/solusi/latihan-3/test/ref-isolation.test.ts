// File: test/ref-isolation.test.ts
import { describe, expect, it } from 'vitest';
import { recordRenderCountSafe } from '../src/ref-isolation.ts';

describe('Latihan 3 — Isolasi Mutasi Ref ke Effect/Event', () => {
  it('menolak mutasi ref pada fase render dan mengizinkannya pada fase commit', () => {
    const box = { count: 0 };
    expect(() => recordRenderCountSafe(box, false)).toThrow(/fase render/i);
    expect(recordRenderCountSafe(box, true)).toBe(1);
  });
});
