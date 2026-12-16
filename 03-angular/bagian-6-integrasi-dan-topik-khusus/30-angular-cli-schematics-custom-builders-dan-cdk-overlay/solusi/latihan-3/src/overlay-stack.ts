// File: src/overlay-stack.ts
export function computeOverlayStackZIndex(
  activeCount: number,
  baseZIndex = 1000
): number {
  return baseZIndex + Math.max(0, activeCount) * 10;
}
