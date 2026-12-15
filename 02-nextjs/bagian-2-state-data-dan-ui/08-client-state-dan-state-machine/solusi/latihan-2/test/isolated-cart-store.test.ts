// File: test/isolated-cart-store.test.ts
import { describe, expect, it } from 'vitest';
import { createIsolatedCartStore } from '../src/isolated-cart-store';

describe('Latihan 2 — Isolasi Zustand Store Factory', () => {
  it('tidak membocorkan state antar dua instance store', () => {
    const reqA = createIsolatedCartStore(1);
    const reqB = createIsolatedCartStore(5);

    reqA.getState().increment();

    expect(reqA.getState().count).toBe(2);
    expect(reqB.getState().count).toBe(5);
  });
});
