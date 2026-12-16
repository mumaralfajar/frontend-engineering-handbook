// File: src/roving-tabindex.ts
export type NavKey = 'ArrowDown' | 'ArrowUp' | 'Home' | 'End';

export function computeNextRovingIndex(
  currentIndex: number,
  totalItems: number,
  key: NavKey
): number {
  if (totalItems <= 0) return -1;
  switch (key) {
    case 'ArrowDown':
      return (currentIndex + 1) % totalItems;
    case 'ArrowUp':
      return (currentIndex - 1 + totalItems) % totalItems;
    case 'Home':
      return 0;
    case 'End':
      return totalItems - 1;
  }
}
