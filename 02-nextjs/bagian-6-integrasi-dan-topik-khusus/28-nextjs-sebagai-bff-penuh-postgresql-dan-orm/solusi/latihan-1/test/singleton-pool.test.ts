// File: test/singleton-pool.test.ts
import { describe, expect, it } from 'vitest';
import { getSingletonPool } from '../src/singleton-pool';

describe('Latihan 1 — Singleton Pool Guard', () => {
  it('hanya memanggil factory satu kali', () => {
    let count = 0;
    const a = getSingletonPool(() => ({ id: ++count }));
    const b = getSingletonPool(() => ({ id: ++count }));
    expect(a).toBe(b);
    expect(count).toBe(1);
  });
});
