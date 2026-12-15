// File: src/app/api/ai/chat/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { parseGenerativeUiBlock, sanitizeAiMarkdown } from '@/lib/generative-ui';
import { checkRateLimit, searchCatalogTool } from '@/server/ai-tools';

const chatBuckets = new Map<string, number[]>();

export async function POST(request: NextRequest) {
  const sessionId = request.headers.get('x-session-id')?.trim();
  if (!sessionId) {
    return NextResponse.json({ error: 'Sesi wajib terautentikasi.' }, { status: 401 });
  }

  const rate = checkRateLimit(chatBuckets, sessionId, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Batas permintaan AI tercapai.' }, { status: 429 });
  }

  const body = (await request.json()) as { prompt?: string };
  const prompt = body.prompt?.trim() ?? 'kopi';
  const items = searchCatalogTool(prompt, 2);

  const safeTextBlock = parseGenerativeUiBlock({
    type: 'text',
    markdown: sanitizeAiMarkdown(`Ditemukan ${items.length} rekomendasi produk untuk "${prompt}".`),
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ event: 'block', block: safeTextBlock })}\n\n`)
      );
      for (const item of items) {
        const card = parseGenerativeUiBlock({
          type: 'product_card',
          id: item.id,
          name: item.name,
          priceIdr: item.priceIdr,
        });
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ event: 'block', block: card })}\n\n`)
        );
      }
      controller.close();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
