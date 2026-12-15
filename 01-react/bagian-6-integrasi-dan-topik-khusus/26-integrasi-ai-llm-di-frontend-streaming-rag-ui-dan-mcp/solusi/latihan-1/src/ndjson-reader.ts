// File: src/ndjson-reader.ts
export async function readTokenStream(
  stream: ReadableStream<Uint8Array>,
  signal: AbortSignal,
  onToken: (token: string) => void,
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        const parsed = JSON.parse(line) as { token?: unknown };
        if (typeof parsed.token === 'string') {
          onToken(parsed.token);
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
