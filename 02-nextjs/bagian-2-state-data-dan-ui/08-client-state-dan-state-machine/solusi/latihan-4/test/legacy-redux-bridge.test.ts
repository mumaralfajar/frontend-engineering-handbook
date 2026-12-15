// File: test/legacy-redux-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { extractInitialCartFromLegacyHydrate } from '../src/legacy-redux-bridge';

describe('Latihan 4 — Jembatan Legacy next-redux-wrapper', () => {
  it('mengekstrak snapshot HYDRATE menjadi initialItems bersih untuk App Router', () => {
    const items = extractInitialCartFromLegacyHydrate({
      __NEXT_REDUX_WRAPPER_HYDRATE__: {
        cart: {
          items: [
            { id: 'NM-101', qty: 2, priceIdr: 85000 },
            { id: 'NM-BAD', qty: 0, priceIdr: 10000 },
          ],
        },
      },
    });

    expect(items).toEqual([{ id: 'NM-101', quantity: 2, priceIdr: 85000 }]);
  });
});
