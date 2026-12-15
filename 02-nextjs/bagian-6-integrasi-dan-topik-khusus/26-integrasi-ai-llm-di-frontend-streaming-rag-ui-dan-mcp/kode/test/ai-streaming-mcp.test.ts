// File: test/ai-streaming-mcp.test.ts
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import {
  parseGenerativeUiBlock,
  sanitizeAiMarkdown,
} from '../src/lib/generative-ui';
import {
  assertServerLlmKeyNotPublic,
  checkRateLimit,
  searchCatalogTool,
} from '../src/server/ai-tools';
import { POST as chatPost } from '../src/app/api/ai/chat/route';

describe('Modul 26 — AI Streaming, RAG Tool & Generative UI Aman', () => {
  it('menerapkan rate limiter sliding-window dan mencegah kebocoran API key LLM', () => {
    const buckets = new Map<string, number[]>();
    expect(checkRateLimit(buckets, 'sess-1', 2, 10_000, 1000).allowed).toBe(true);
    expect(checkRateLimit(buckets, 'sess-1', 2, 10_000, 2000).allowed).toBe(true);
    expect(checkRateLimit(buckets, 'sess-1', 2, 10_000, 3000).allowed).toBe(false);

    expect(() =>
      assertServerLlmKeyNotPublic({ NEXT_PUBLIC_OPENAI_API_KEY: 'sk-test' })
    ).toThrow(/NEXT_PUBLIC_/);
  });

  it('memvalidasi whitelist Generative UI Zod dan menyaring vektor XSS Markdown', () => {
    expect(
      parseGenerativeUiBlock({
        type: 'product_card',
        id: 'nm-01',
        name: 'Kopi Gayo',
        priceIdr: 85000,
      }).type
    ).toBe('product_card');

    expect(() =>
      parseGenerativeUiBlock({ type: 'raw_html_iframe', html: '<iframe>' })
    ).toThrow();

    const cleaned = sanitizeAiMarkdown(
      'Cek [promo](javascript:alert(1)) <script>evil()</script> <img onerror="x()" src="a">'
    );
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('javascript:');
    expect(cleaned).not.toContain('onerror=');
  });

  it('endpoint POST /api/ai/chat menolak tanpa sesi dan mengalirkan SSE product_card', async () => {
    const unauthReq = new NextRequest('https://nusamarket.test/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ prompt: 'kopi' }),
    });
    const unauthRes = await chatPost(unauthReq);
    expect(unauthRes.status).toBe(401);

    const authReq = new NextRequest('https://nusamarket.test/api/ai/chat', {
      method: 'POST',
      headers: { 'x-session-id': 'sess-valid' },
      body: JSON.stringify({ prompt: 'kopi' }),
    });
    const authRes = await chatPost(authReq);
    expect(authRes.status).toBe(200);
    expect(authRes.headers.get('Content-Type')).toContain('text/event-stream');

    const text = await authRes.text();
    expect(text).toContain('Kopi Arabika Gayo 250g');
    expect(searchCatalogTool('kopi')).toHaveLength(1);
  });
});
