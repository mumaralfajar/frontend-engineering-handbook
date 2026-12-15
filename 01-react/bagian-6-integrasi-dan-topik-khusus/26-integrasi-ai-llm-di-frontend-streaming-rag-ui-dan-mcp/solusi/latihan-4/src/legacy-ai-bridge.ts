// File: src/legacy-ai-bridge.ts
export async function streamWithLegacyFallback(params: {
  streamChunks?: AsyncIterable<string>;
  legacyFetchFull: () => Promise<string>;
  onToken: (text: string) => void;
}): Promise<string> {
  if (params.streamChunks) {
    let total = '';
    for await (const chunk of params.streamChunks) {
      total += chunk;
      params.onToken(chunk);
    }
    return total;
  }

  const full = await params.legacyFetchFull();
  params.onToken(full);
  return full;
}
