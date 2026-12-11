// File: src/heavy-report.ts
import { type CartLineItem, calculateSubtotalIdr, formatIdr } from './math-utils.ts';

export const HEAVY_REPORT_CHUNK_MARKER = 'CHUNK_HEAVY_REPORT_F12';

export function generateQuarterlySummary(items: readonly CartLineItem[]): string {
  const subtotal = calculateSubtotalIdr(items);
  return `[${HEAVY_REPORT_CHUNK_MARKER}] Total ${items.length} baris: ${formatIdr(subtotal)}`;
}
