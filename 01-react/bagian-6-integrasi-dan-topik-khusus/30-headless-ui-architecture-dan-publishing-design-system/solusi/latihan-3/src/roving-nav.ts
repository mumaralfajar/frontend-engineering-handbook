// File: src/roving-nav.ts
export function computeNextRovingIndex(
  currentIndex: number,
  total: number,
  key: 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End',
): number {
  if (total <= 0) return -1;
  if (key === 'Home') return 0;
  if (key === 'End') return total - 1;
  if (key === 'ArrowRight') return (currentIndex + 1) % total;
  return (currentIndex - 1 + total) % total;
}
