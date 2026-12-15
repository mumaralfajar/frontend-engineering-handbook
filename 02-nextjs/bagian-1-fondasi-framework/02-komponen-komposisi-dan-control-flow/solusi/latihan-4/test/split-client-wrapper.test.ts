// File: test/split-client-wrapper.test.ts
import { describe, expect, it } from 'vitest';
import { splitMonolithicClientPage } from '../src/split-client-wrapper.ts';

describe('Latihan 4 — Memecah Wrapper Client Monolitik', () => {
  it('memisahkan bagian statis/SSR ke serverParts dan bagian interaktif ke clientIslands', () => {
    const plan = splitMonolithicClientPage([
      { name: 'HeroEditorial', interactive: false },
      { name: 'AddToCartButton', interactive: true },
    ]);
    expect(plan).toEqual({
      serverParts: ['HeroEditorial'],
      clientIslands: ['AddToCartButton'],
    });
  });
});
