// File: src/lib/sse-format.ts
export interface SseEventFrame {
  readonly id: string;
  readonly event: string;
  readonly data: unknown;
}

export function formatSseFrame(frame: SseEventFrame): string {
  return `id: ${frame.id}\nevent: ${frame.event}\ndata: ${JSON.stringify(frame.data)}\n\n`;
}

export function parseSseFrame(rawChunk: string): SseEventFrame | null {
  const lines = rawChunk.split(/\r?\n/);
  let id = '';
  let event = 'message';
  let dataStr = '';

  for (const line of lines) {
    if (line.startsWith('id:')) id = line.slice(3).trim();
    else if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) dataStr = line.slice(5).trim();
  }

  if (!id || !dataStr) return null;
  return { id, event, data: JSON.parse(dataStr) };
}
