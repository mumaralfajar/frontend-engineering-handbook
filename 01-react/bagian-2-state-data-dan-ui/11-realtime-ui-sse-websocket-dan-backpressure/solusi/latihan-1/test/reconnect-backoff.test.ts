// File: test/reconnect-backoff.test.ts
import { describe, expect, it } from 'vitest';
import { computeReconnectDelayMs } from '../src/reconnect-backoff.ts';

describe('Latihan 1 · computeReconnectDelayMs', () => {
  it('menaikkan jeda secara eksponensial hingga batas maxMs meski ada jitter', () => {
    expect(computeReconnectDelayMs(0, 500, 4000)).toBe(500);
    expect(computeReconnectDelayMs(1, 500, 4000)).toBe(1000);
    expect(computeReconnectDelayMs(3, 500, 4000)).toBe(4000);
    expect(computeReconnectDelayMs(10, 500, 4000, 0.25)).toBeLessThanOrEqual(4000);
  });
});
