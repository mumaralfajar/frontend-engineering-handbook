// File: src/token-audit.mjs
function lum(hex) {
  const clean = hex.replace(/^#/, '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = Number.parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const la = lum(a);
  const lb = lum(b);
  return Number(((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)).toFixed(2));
}

export function auditThemeCssTokens(cssText, resolvedPairs) {
  const hasPrimitives = /--raw-/.test(cssText);
  const hasLight = /\[data-theme="light"\]/.test(cssText);
  const hasDark = /\[data-theme="dark"\]/.test(cssText);
  const failures = [];

  for (const [label, pair] of Object.entries(resolvedPairs)) {
    const ratio = contrast(pair.fg, pair.bg);
    if (ratio < 4.5) {
      failures.push(`${label} kontras ${ratio}:1 di bawah WCAG AA 4.5:1`);
    }
  }

  return {
    ok: hasPrimitives && hasLight && hasDark && failures.length === 0,
    hasPrimitives,
    hasLight,
    hasDark,
    failures,
  };
}
