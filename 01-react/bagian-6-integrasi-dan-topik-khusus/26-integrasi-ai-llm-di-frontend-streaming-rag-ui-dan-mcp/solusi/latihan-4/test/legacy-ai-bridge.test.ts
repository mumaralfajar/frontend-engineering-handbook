// File: test/legacy-ai-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { streamWithLegacyFallback } from '../src/legacy-ai-bridge.ts';

describe('Latihan 4 — Migrasi Spinner Request-Response ke Progressive Stream', () => {
  it('memanggil onToken secara progresif saat stream tersedia dan tetap kompatibel dengan endpoint legacy', async () => {
    const received: string[] = [];
    async function* gen() {
      yield 'Halo ';
      yield 'klinik!';
    }
    const streamed = await streamWithLegacyFallback({
      streamChunks: gen(),
      legacyFetchFull: async () => 'fallback',
      onToken: (t) => received.push(t),
    });
    expect(streamed).toBe('Halo klinik!');
    expect(received).toEqual(['Halo ', 'klinik!']);
  });
});
