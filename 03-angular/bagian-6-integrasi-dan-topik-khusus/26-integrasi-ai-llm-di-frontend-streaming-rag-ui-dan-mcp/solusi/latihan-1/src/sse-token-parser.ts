// File: src/sse-token-parser.ts
export function parseSseTokenChunk(rawChunk: string): string {
  return rawChunk
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart())
    .filter((payload) => payload !== '[DONE]')
    .join('');
}
