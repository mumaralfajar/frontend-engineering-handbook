// File: src/hidpi-canvas.ts
export function computeCanvasBackingSize(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
): { readonly width: number; readonly height: number } {
  const safeDpr = Math.max(1, devicePixelRatio);
  return {
    width: Math.round(cssWidth * safeDpr),
    height: Math.round(cssHeight * safeDpr),
  };
}
