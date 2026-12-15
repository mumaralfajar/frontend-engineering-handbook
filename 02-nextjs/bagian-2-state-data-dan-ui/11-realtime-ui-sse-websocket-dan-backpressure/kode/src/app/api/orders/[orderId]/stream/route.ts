// File: src/app/api/orders/[orderId]/stream/route.ts
import { formatSseFrame } from '../../../../../lib/sse-format';

const QRIS_STEPS = ['WAITING_PAYMENT', 'SCAN_DETECTED', 'PAID'] as const;

export async function GET(
  request: Request,
  context: { params: Promise<{ orderId: string }> },
): Promise<Response> {
  const { orderId } = await context.params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let stepIndex = 0;
      let closed = false;

      const closeStream = () => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        request.signal.removeEventListener('abort', closeStream);
        try {
          controller.close();
        } catch {
          // Stream sudah ditutup.
        }
      };

      const pushNext = () => {
        if (closed || stepIndex >= QRIS_STEPS.length) {
          closeStream();
          return;
        }
        const status = QRIS_STEPS[stepIndex];
        const frame = formatSseFrame({
          id: String(stepIndex + 1),
          event: 'qris-status',
          data: { orderId, status },
        });
        controller.enqueue(encoder.encode(frame));
        stepIndex += 1;
        if (stepIndex >= QRIS_STEPS.length) {
          closeStream();
        }
      };

      request.signal.addEventListener('abort', closeStream);
      pushNext();
      const timer = setInterval(pushNext, 25);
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
