// File: src/ai/stream-client.ts
import { parseAiToolProposal, type AiToolProposal } from './tool-call-schema.ts';

export interface RagCitation {
  readonly docId: string;
  readonly title: string;
}

export type StreamChunkEvent =
  | { readonly type: 'token'; readonly text: string }
  | { readonly type: 'citation'; readonly citation: RagCitation }
  | { readonly type: 'tool_proposal'; readonly proposal: AiToolProposal };

export async function consumeNdjsonStream(params: {
  stream: ReadableStream<Uint8Array>;
  signal?: AbortSignal;
  onEvent: (event: StreamChunkEvent) => void;
}): Promise<{ aborted: boolean }> {
  const reader = params.stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const onAbort = () => {
    void reader.cancel();
  };
  params.signal?.addEventListener('abort', onAbort, { once: true });

  try {
    while (true) {
      if (params.signal?.aborted) {
        return { aborted: true };
      }
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const parsed = JSON.parse(trimmed) as Record<string, unknown>;
        if (parsed.type === 'token' && typeof parsed.text === 'string') {
          params.onEvent({ type: 'token', text: parsed.text });
        } else if (
          parsed.type === 'citation' &&
          typeof parsed.docId === 'string' &&
          typeof parsed.title === 'string'
        ) {
          params.onEvent({
            type: 'citation',
            citation: { docId: parsed.docId, title: parsed.title },
          });
        } else if (parsed.type === 'tool_proposal') {
          const proposal = parseAiToolProposal(parsed.payload);
          if (proposal) {
            params.onEvent({ type: 'tool_proposal', proposal });
          }
        }
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      const parsed = JSON.parse(buffer.trim()) as Record<string, unknown>;
      if (parsed.type === 'token' && typeof parsed.text === 'string') {
        params.onEvent({ type: 'token', text: parsed.text });
      }
    }

    return { aborted: Boolean(params.signal?.aborted) };
  } finally {
    params.signal?.removeEventListener('abort', onAbort);
    reader.releaseLock();
  }
}
