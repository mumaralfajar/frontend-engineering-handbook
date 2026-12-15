// File: test/ppr-slot.test.ts
import { describe, expect, it } from 'vitest';
import { classifyPprSlot } from '../src/ppr-slot';

describe('Latihan 2 — Klasifikasi Slot PPR', () => {
  it('memisahkan static-shell dan dynamic-suspense', () => {
    expect(classifyPprSlot(false, true)).toBe('static-shell');
    expect(classifyPprSlot(true, false)).toBe('dynamic-suspense');
  });
});
