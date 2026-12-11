// File: src/grid-audit.mjs
export function computeAutoColumns({
  containerWidthPx,
  minTrackPx = 240,
  gapPx = 16,
  itemCount = 3,
  mode = 'auto-fit',
}) {
  const safeMin = Math.min(minTrackPx, containerWidthPx);
  const maxCols = Math.max(1, Math.floor((containerWidthPx + gapPx) / (safeMin + gapPx)));
  const columns = mode === 'auto-fit' ? Math.max(1, Math.min(maxCols, itemCount)) : maxCols;
  const widthPx = Number(
    ((containerWidthPx - Math.max(0, columns - 1) * gapPx) / columns).toFixed(2),
  );
  return { maxCols, columns, widthPx };
}

export function validateSubgridDeckCss(cssText) {
  const missing = [];
  if (!/repeat\(\s*auto-fit\s*,\s*minmax\(\s*min\(\s*240px\s*,\s*100%\s*\)\s*,\s*1fr\s*\)\s*\)/.test(cssText)) {
    missing.push('grid-template-columns harus memakai repeat(auto-fit, minmax(min(240px, 100%), 1fr))');
  }
  if (!/grid-row:\s*span\s+3/.test(cssText)) {
    missing.push('Setiap kartu subgrid harus merentang 3 baris (grid-row: span 3)');
  }
  if (!/grid-template-rows:\s*subgrid/.test(cssText)) {
    missing.push('Setiap kartu harus menggunakan grid-template-rows: subgrid');
  }
  return { ok: missing.length === 0, missing };
}
