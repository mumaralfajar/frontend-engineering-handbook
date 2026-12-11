// File: src/feature-chunk.ts
export const ASYNC_FEATURE_MARKER = 'DYNAMIC_EXPORT_CHUNK_LATIHAN_3';

export function buildCsvPreview(rows: readonly string[]): string {
  return `[${ASYNC_FEATURE_MARKER}] ${rows.join(';')}`;
}
