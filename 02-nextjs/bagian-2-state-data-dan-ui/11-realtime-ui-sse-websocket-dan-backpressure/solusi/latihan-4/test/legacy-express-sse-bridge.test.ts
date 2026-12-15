// File: test/legacy-express-sse-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { createWebSseResponse } from '../src/legacy-express-sse-bridge';

describe('Latihan 4 — Jembatan Legacy Express SSE ke ReadableStream', () => {
  it('menghasilkan Response text/event-stream yang berisi chunk ter-encode', async () => {
    const res = createWebSseResponse((emit, close) => {
      emit('READY');
      close();
    });
    expect(res.headers.get('Content-Type')).toContain('text/event-stream');
    expect(await res.text()).toBe('data: READY\n\n');
  });
});
