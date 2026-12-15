// File: test/backoff.test.ts
import { describe, expect, it } from 'vitest';
import { getExponentialBackoffMs } from '../src/backoff';

describe('Latihan 3 — Exponential Backoff', () => {
  it('menggandakan jeda hingga mencapai batas capMs', () => {
    expect(getExponentialBackoffMs(0, 250, 2000)).toBe(250);
    expect(getExponentialBackoffMs(2, 250, 2000)).toBe(1000);
    expect(getExponentialBackoffMs(5, 250, 2000)).toBe(2000);
  });
});
