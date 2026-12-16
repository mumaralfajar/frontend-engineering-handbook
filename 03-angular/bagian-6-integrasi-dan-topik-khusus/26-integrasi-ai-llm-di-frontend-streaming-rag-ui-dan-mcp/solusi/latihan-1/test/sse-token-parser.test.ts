// File: test/sse-token-parser.test.ts
import { describe, expect, it } from 'vitest';
import { parseSseTokenChunk } from '../src/sse-token-parser';

describe('M26 Latihan 1 · Parser SSE Token', () => {
  it('mengekstrak token dari baris data SSE dan mengabaikan [DONE]', () => {
    const chunk = 'event: token\ndata: Halo \ndata: FinCore\ndata: [DONE]\n';
    expect(parseSseTokenChunk(chunk)).toBe('Halo FinCore');
  });
});
