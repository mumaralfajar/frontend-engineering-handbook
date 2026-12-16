// File: src/grid-keyboard.ts
export function resolveNextGridRowIndex(
  current: number,
  key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End',
  totalRows: number
): number {
  if (totalRows <= 0) return -1;
  if (key === 'Home') return 0;
  if (key === 'End') return totalRows - 1;
  if (key === 'ArrowDown') return Math.min(totalRows - 1, current + 1);
  return Math.max(0, current - 1);
}
