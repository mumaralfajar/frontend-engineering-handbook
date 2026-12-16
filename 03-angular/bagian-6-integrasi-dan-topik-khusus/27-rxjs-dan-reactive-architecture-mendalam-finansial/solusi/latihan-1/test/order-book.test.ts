// File: test/order-book.test.ts
import { describe, expect, it } from 'vitest';
import { aggregateOrderBook } from '../src/order-book';

describe('M27 Latihan 1 · Akumulasi Order Book', () => {
  it('mengakumulasi volume bid dan ask per pasangan mata uang secara murni', () => {
    const book = aggregateOrderBook([
      { pair: 'USD/IDR', bidVolume: 100, askVolume: 50 },
      { pair: 'USD/IDR', bidVolume: 40, askVolume: 25 },
      { pair: 'EUR/IDR', bidVolume: 10, askVolume: 15 },
    ]);
    expect(book['USD/IDR']).toEqual({ bidVolume: 140, askVolume: 75 });
    expect(book['EUR/IDR']).toEqual({ bidVolume: 10, askVolume: 15 });
  });
});
