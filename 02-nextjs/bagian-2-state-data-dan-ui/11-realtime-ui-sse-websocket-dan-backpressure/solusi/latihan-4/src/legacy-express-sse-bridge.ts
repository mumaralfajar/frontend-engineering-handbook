// File: src/legacy-express-sse-bridge.ts
export function createWebSseResponse(
  produce: (emit: (data: string) => void, close: () => void) => void,
): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      produce(
        (data) => controller.enqueue(encoder.encode(`data: ${data}\n\n`)),
        () => controller.close(),
      );
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
    },
  });
}
