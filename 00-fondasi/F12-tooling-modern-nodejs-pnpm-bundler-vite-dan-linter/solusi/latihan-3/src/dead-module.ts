// File: src/dead-module.ts
export const DEAD_CODE_MARKER = 'NEVER_SHIPPED_TO_BROWSER_MARKER_999';

export function activeFormatter(value: number): string {
  return `Rp ${value.toLocaleString('id-ID')}`;
}
