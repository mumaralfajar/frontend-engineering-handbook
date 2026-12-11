// File: src/a11y-checker.mjs

function normalizeHex(hex) {
  const clean = String(hex).trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return clean
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return clean;
  }
  throw new Error(`Format warna hex tidak valid: ${hex}`);
}

/**
 * Menghitung relative luminance (0..1) menurut rumus WCAG 2.2.
 */
export function relativeLuminance(hex) {
  const full = normalizeHex(hex);
  const channels = [0, 2, 4].map((offset) => {
    const srgb = Number.parseInt(full.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * Menghitung rasio kontras antara dua warna hex (1..21).
 */
export function contrastRatio(hexA, hexB) {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Memeriksa apakah pasangan foreground/background memenuhi ambang WCAG 2.2 AA.
 */
export function meetsWcagAA(foregroundHex, backgroundHex, { largeText = false } = {}) {
  const threshold = largeText ? 3.0 : 4.5;
  const ratio = contrastRatio(foregroundHex, backgroundHex);
  return {
    passes: ratio >= threshold,
    ratio: Number(ratio.toFixed(2)),
    threshold,
  };
}

/**
 * Mengaudit HTML statis untuk semantik landmark, urutan heading, label form, dan interaksi keyboard.
 */
export function auditHtmlAccessibility(html) {
  const errors = [];

  if (!/<html\b[^>]*\blang=["'][a-z-]+["']/i.test(html)) {
    errors.push({ code: 'MISSING_LANG', message: 'Elemen <html> wajib memiliki atribut lang.' });
  }

  const mainMatches = [...html.matchAll(/<main\b[^>]*>/gi)];
  if (mainMatches.length !== 1) {
    errors.push({ code: 'INVALID_MAIN_LANDMARK', message: 'Dokumen harus memiliki tepat satu <main> landmark.' });
  }

  const hasSkipLink = /<a\b[^>]*href=["']#[a-z0-9_-]+["'][^>]*>[\s\S]*?(lewati|skip)/i.test(html);
  if (!hasSkipLink) {
    errors.push({ code: 'MISSING_SKIP_LINK', message: 'Tidak ditemukan skip link menuju konten utama.' });
  }

  const headings = [...html.matchAll(/<h([1-6])\b[^>]*>/gi)].map((m) => Number(m[1]));
  if (headings.filter((h) => h === 1).length !== 1) {
    errors.push({ code: 'INVALID_H1_COUNT', message: 'Dokumen sebaiknya memiliki tepat satu <h1>.' });
  }
  for (let i = 1; i < headings.length; i += 1) {
    if (headings[i] - headings[i - 1] > 1) {
      errors.push({
        code: 'SKIPPED_HEADING_LEVEL',
        message: `Urutan heading melompat dari <h${headings[i - 1]}> ke <h${headings[i]}>.`,
      });
    }
  }

  if (/<(div|span)\b[^>]*\bonclick=/i.test(html)) {
    errors.push({
      code: 'NON_SEMANTIC_CLICKABLE',
      message: 'Elemen <div> atau <span> memakai onclick; gunakan <button> atau <a href> native.',
    });
  }

  for (const m of html.matchAll(/\btabindex=["']?(\d+)["']?/gi)) {
    if (Number(m[1]) > 0) {
      errors.push({
        code: 'POSITIVE_TABINDEX',
        message: `Hindari tabindex="${m[1]}" (> 0) karena mengacaukan urutan fokus Tab alami.`,
      });
    }
  }

  for (const m of html.matchAll(/<img\b([^>]*)>/gi)) {
    if (!/\balt=/i.test(m[1])) {
      errors.push({ code: 'MISSING_IMG_ALT', message: 'Setiap <img> wajib memiliki atribut alt.' });
    }
  }

  const labelTargets = new Set(
    [...html.matchAll(/<label\b[^>]*\bfor=["']([^"']+)["']/gi)].map((m) => m[1]),
  );

  for (const m of html.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)) {
    const attrs = m[2];
    if (/\btype=["'](hidden|submit|button|reset)["']/i.test(attrs)) {
      continue;
    }
    const idMatch = attrs.match(/\bid=["']([^"']+)["']/i);
    const hasAriaLabel = /\b(aria-label|aria-labelledby)=/i.test(attrs);
    if (!hasAriaLabel && (!idMatch || !labelTargets.has(idMatch[1]))) {
      errors.push({
        code: 'UNLABELED_CONTROL',
        message: `Kontrol <${m[1].toLowerCase()}> belum terhubung ke <label for="..."> maupun aria-label.`,
      });
    }
  }

  return { ok: errors.length === 0, errors };
}
