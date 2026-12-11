// File: src/box-clamp.mjs
export function compareBoxModels({ widthPx, paddingInlinePx, borderInlinePx }) {
  const chromePx = 2 * paddingInlinePx + 2 * borderInlinePx;
  return {
    contentBoxTotalPx: widthPx + chromePx,
    borderBoxTotalPx: widthPx,
    borderBoxInnerContentPx: Math.max(0, widthPx - chromePx),
  };
}

export function remToPx(remValue, rootFontSizePx = 16) {
  if (rootFontSizePx <= 0) {
    throw new RangeError('rootFontSizePx harus lebih besar dari 0.');
  }
  return Number((remValue * rootFontSizePx).toFixed(2));
}

export function calculateFluidClamp({
  minRem,
  baseRem,
  slopeVw,
  maxRem,
  viewportWidthPx,
  rootFontSizePx = 16,
}) {
  const minPx = remToPx(minRem, rootFontSizePx);
  const maxPx = remToPx(maxRem, rootFontSizePx);
  if (minPx > maxPx) {
    throw new RangeError('minRem tidak boleh melebihi maxRem.');
  }
  const preferredPx = Number(
    (remToPx(baseRem, rootFontSizePx) + (slopeVw / 100) * viewportWidthPx).toFixed(2),
  );
  const resolvedPx = Math.min(maxPx, Math.max(minPx, preferredPx));
  return {
    minPx,
    preferredPx,
    maxPx,
    resolvedPx,
    boundedBy: resolvedPx === minPx ? 'min' : resolvedPx === maxPx ? 'max' : 'preferred',
  };
}
