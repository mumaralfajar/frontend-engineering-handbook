// File: src/virtual-window.ts
export interface VirtualWindow {
  readonly startIndex: number;
  readonly endIndex: number;
}

export function computeVirtualWindow(
  scrollTopPx: number,
  viewportHeightPx: number,
  itemHeightPx: number,
  totalItems: number,
  overscan = 2
): VirtualWindow {
  const firstVisible = Math.floor(Math.max(0, scrollTopPx) / itemHeightPx);
  const visibleCount = Math.ceil(viewportHeightPx / itemHeightPx);
  return {
    startIndex: Math.max(0, firstVisible - overscan),
    endIndex: Math.min(totalItems, firstVisible + visibleCount + overscan),
  };
}
