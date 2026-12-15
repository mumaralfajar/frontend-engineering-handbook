// File: test/ndjson-reader.test.ts
import { describe, expect, it } from 'vitest';
import { readTokenStream } from '../src/ndjson-reader.ts';

describe('Latihan 1 — ReadableStream NDJSON & AbortController', () => {
  it('merakit potongan chunk UTF-8 terpecah antar frame', async () => {
    const encoder = new TextEncoder();
    const full = `${JSON.stringify({ token: 'Halo ' })}\n${JSON.stringify({ token: 'AntreRapi' })}\n`;
    const bytes = encoder.encode(full);
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(bytes.slice(0, 12));
        c.enqueue(bytes.slice(12));
        c.close();
      },
    });

    const tokens: string[] = [];
    await readTokenStream(stream, new AbortController().signal, (t) => tokens.push(t));
    expect(tokens.join('')).toBe('Halo AntreRapi');
  });
});
