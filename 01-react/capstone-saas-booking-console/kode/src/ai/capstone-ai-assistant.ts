// File: src/ai/capstone-ai-assistant.ts
import DOMPurify from 'dompurify';
import { z } from 'zod';

export const capstoneToolCallSchema = z.discriminatedUnion('tool', [
  z.object({
    tool: z.literal('check_slots'),
    tenantSlug: z.string().min(1),
    dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  z.object({
    tool: z.literal('reschedule_booking'),
    bookingId: z.string().min(1),
    newSlotIso: z.string().min(1),
    requiresUserConfirmation: z.literal(true),
  }),
]);

export type CapstoneAiToolCall = z.infer<typeof capstoneToolCallSchema>;

export function sanitizeAssistantMarkdown(rawHtml: string): string {
  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS: ['p', 'strong', 'code', 'ul', 'li', 'br'],
    ALLOWED_ATTR: [],
  });
}

export function parseCapstoneToolProposal(raw: unknown): CapstoneAiToolCall | null {
  const res = capstoneToolCallSchema.safeParse(raw);
  return res.success ? res.data : null;
}

export async function consumeCapstoneAiStream(params: {
  stream: ReadableStream<Uint8Array>;
  signal: AbortSignal;
  onToken: (text: string) => void;
  onToolProposal?: (proposal: CapstoneAiToolCall) => void;
}): Promise<{ aborted: boolean }> {
  const reader = params.stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const onAbort = () => {
    void reader.cancel();
  };
  params.signal.addEventListener('abort', onAbort, { once: true });

  try {
    while (!params.signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.trim()) continue;
        const evt = JSON.parse(line) as Record<string, unknown>;
        if (evt.type === 'token' && typeof evt.text === 'string') {
          params.onToken(evt.text);
        } else if (evt.type === 'tool_proposal') {
          const proposal = parseCapstoneToolProposal(evt.payload);
          if (proposal) params.onToolProposal?.(proposal);
        }
      }
    }
    return { aborted: params.signal.aborted };
  } finally {
    params.signal.removeEventListener('abort', onAbort);
    reader.releaseLock();
  }
}
