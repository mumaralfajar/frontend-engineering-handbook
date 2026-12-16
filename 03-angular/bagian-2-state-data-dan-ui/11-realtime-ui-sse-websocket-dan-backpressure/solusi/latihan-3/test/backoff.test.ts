// File: test/backoff.test.ts
import { describe, expect, it } from 'vitest';
import { computeReconnectDelayMs } from '../src/backoff.js';

describe('Latihan 3 · Exponential Backoff', () => {
  it('menggandakan delay tiap attempt dan berhenti di maxDelayMs', () => {
    expect(computeReconnectDelayMs(0)).toBe(500);
    expect(computeReconnectDelayMs(1)).toBe(1000);
    expect(computeReconnectDelayMs(2)).toBe(2000);
    expect(computeReconnectDelayMs(10)).toBe(30000);
  });
});
