// File: src/wcag-contrast.mjs

function parseHex(hex) {
  const raw = String(hex).trim().replace(/^#/, '');
  const full =
    raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  if (!/^[0-9a-f]{6}$/i.test(full)) {
    throw new Error(`Hex warna tidak valid: ${hex}`);
  }
  return full;
}

export function relativeLuminance(hex) {
  const full = parseHex(hex);
  const [r, g, b] = [0, 2, 4].map((idx) => {
    const v = Number.parseInt(full.slice(idx, idx + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA, hexB) {
  const a = relativeLuminance(hexA);
  const b = relativeLuminance(hexB);
  const [light, dark] = a >= b ? [a, b] : [b, a];
  return (light + 0.05) / (dark + 0.05);
}

export function meetsWcagAA(foreground, background, { largeText = false } = {}) {
  const ratio = contrastRatio(foreground, background);
  const minimum = largeText ? 3.0 : 4.5;
  return {
    passes: ratio >= minimum,
    ratio: Number(ratio.toFixed(2)),
    minimum,
  };
}
