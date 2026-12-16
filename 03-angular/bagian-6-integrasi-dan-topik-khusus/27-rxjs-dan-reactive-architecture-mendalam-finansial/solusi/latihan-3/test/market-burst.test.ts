// File: test/market-burst.test.ts
import { describe, expect, it } from 'vitest';
import { throttleMarketBurst } from '../src/market-burst';

describe('M27 Latihan 3 · Backpressure Burst Tick', () => {
  it('menyaring tick yang berjarak lebih rapat dari windowMs', () => {
    const filtered = throttleMarketBurst(
      [
        { timestampMs: 100, price: 16000 },
        { timestampMs: 120, price: 16005 },
        { timestampMs: 250, price: 16010 },
      ],
      100
    );
    expect(filtered).toEqual([
      { timestampMs: 100, price: 16000 },
      { timestampMs: 250, price: 16010 },
    ]);
  });
});
