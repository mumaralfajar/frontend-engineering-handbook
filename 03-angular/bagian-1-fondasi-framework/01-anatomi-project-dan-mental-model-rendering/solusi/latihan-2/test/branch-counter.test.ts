// File: test/branch-counter.test.ts
import { describe, expect, it } from 'vitest';
import { createBranchCounter } from '../src/branch-counter';

describe('Latihan 2 — Model State Portal Berbasis Signal', () => {
  it('memperbarui computed status saat count bertambah', () => {
    const branch = createBranchCounter(4);
    expect(branch.status()).toBe('Normal');
    branch.increment();
    expect(branch.count()).toBe(5);
    expect(branch.status()).toBe('Padat');
  });
});
