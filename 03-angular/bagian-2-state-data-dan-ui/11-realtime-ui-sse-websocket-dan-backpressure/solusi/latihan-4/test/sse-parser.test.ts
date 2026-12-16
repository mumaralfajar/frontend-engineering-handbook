// File: test/sse-parser.test.ts
import { describe, expect, it } from 'vitest';
import { parseSseFrame } from '../src/sse-parser.js';

describe('Latihan 4 · SSE Frame Parser', () => {
  it('mengekstrak id, event, dan multi-line data dari frame SSE', () => {
    const parsed = parseSseFrame(
      'id: 42\nevent: mutation\ndata: {"seq":42}\ndata: {"ok":true}'
    );
    expect(parsed).toEqual({
      id: '42',
      event: 'mutation',
      data: '{"seq":42}\n{"ok":true}',
    });
  });
});
