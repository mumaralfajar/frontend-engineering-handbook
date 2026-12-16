// File: src/app/api/ai/assistant/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  AssistantBlockSchema,
  sanitizeAiMarkdown,
  searchCatalogAssistantTool,
} from '../../../../lib/ai-assistant';

const AssistantRequestSchema = z.object({
  query: z.string().max(500).optional(),
});

const rateBuckets = new Map<string, number[]>();

export async function POST(request: NextRequest) {
  const sessionId =
    request.headers.get('x-session-id')?.trim() ??
    request.cookies.get('nusamarket_session')?.value?.trim();
  if (!sessionId) {
    return NextResponse.json(
      { error: 'Sesi pengguna diperlukan untuk asisten belanja AI.' },
      { status: 401 }
    );
  }

  const now = Date.now();
  const hits = (rateBuckets.get(sessionId) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= 20) {
    return NextResponse.json({ error: 'Rate limit tercapai.' }, { status: 429 });
  }
  hits.push(now);
  rateBuckets.set(sessionId, hits);

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Body JSON tidak valid.' }, { status: 400 });
  }

  const parsedBody = AssistantRequestSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return NextResponse.json({ error: 'Parameter query tidak valid.' }, { status: 400 });
  }
  const query = parsedBody.data.query?.trim() || 'kopi';
  const items = searchCatalogAssistantTool(query);

  const textBlock = AssistantBlockSchema.parse({
    type: 'text',
    markdown: sanitizeAiMarkdown(
      `Berikut ${items.length} rekomendasi produk untuk "${query}".`
    ),
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ event: 'block', block: textBlock })}\n\n`)
      );
      for (const item of items) {
        const card = AssistantBlockSchema.parse({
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
