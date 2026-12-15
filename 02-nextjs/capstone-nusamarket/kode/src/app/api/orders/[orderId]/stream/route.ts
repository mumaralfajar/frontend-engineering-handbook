// File: src/app/api/orders/[orderId]/stream/route.ts
const QRIS_SEQUENCE = ['WAITING_PAYMENT', 'SCAN_DETECTED', 'PAID'] as const;

export async function GET(
  request: Request,
  context: { params: Promise<{ orderId: string }> },
): Promise<Response> {
  const { orderId } = await context.params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let idx = 0;
      let closed = false;

      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        request.signal.removeEventListener('abort', cleanup);
        try {
          controller.close();
        } catch {
          // Stream sudah ditutup.
        }
      };

      const emitNext = () => {
        if (closed || idx >= QRIS_SEQUENCE.length) {
          cleanup();
          return;
        }
        const status = QRIS_SEQUENCE[idx];
        const frame = `id: ${idx + 1}\nevent: qris-status\ndata: ${JSON.stringify({ orderId, status })}\n\n`;
        controller.enqueue(encoder.encode(frame));
        idx += 1;
        if (idx >= QRIS_SEQUENCE.length) {
          cleanup();
        }
      };

      request.signal.addEventListener('abort', cleanup);
      emitNext();
      const timer = setInterval(emitNext, 20);
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
