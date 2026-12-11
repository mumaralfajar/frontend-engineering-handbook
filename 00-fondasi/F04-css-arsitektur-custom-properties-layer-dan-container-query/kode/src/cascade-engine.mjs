// File: src/cascade-engine.mjs
function splitTopLevelCommas(input) {
  const parts = [];
  let depthParen = 0;
  let depthBracket = 0;
  let quote = null;
  let current = '';

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      current += ch;
      if (ch === quote && input[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '(') depthParen += 1;
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '[') depthBracket += 1;
    else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);

    if (ch === ',' && depthParen === 0 && depthBracket === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function readBalancedParen(str, openIdx) {
  let depth = 0;
  let quote = null;
  for (let i = openIdx; i < str.length; i += 1) {
    const ch = str[i];
    if (quote) {
      if (ch === quote && str[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) {
        return { inner: str.slice(openIdx + 1, i), endIdx: i };
      }
    }
  }
  throw new SyntaxError(`Kurung tidak seimbang pada selector: ${str}`);
}

export function compareSpecificity(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  return 0;
}

function maxSpecificityOfList(argListStr) {
  const items = splitTopLevelCommas(argListStr);
  let best = [0, 0, 0];
  for (const item of items) {
    const clean = item.replace(/^[>+~]\s*/, '').trim();
    if (!clean) continue;
    const spec = calculateSpecificity(clean);
    if (compareSpecificity(spec, best) > 0) best = spec;
  }
  return best;
}

export function calculateSpecificity(selector) {
  const trimmed = selector.trim();
  if (!trimmed) return [0, 0, 0];

  const multi = splitTopLevelCommas(trimmed);
  if (multi.length > 1) {
    return maxSpecificityOfList(trimmed);
  }

  let ids = 0;
  let classes = 0;
  let types = 0;
  let i = 0;

  while (i < trimmed.length) {
    const ch = trimmed[i];
    if (/\s|>|\+|~/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '*') {
      i += 1;
      continue;
    }
    if (ch === '#') {
      ids += 1;
      i += 1;
      while (i < trimmed.length && /[A-Za-z0-9_-]/.test(trimmed[i])) i += 1;
      continue;
    }
    if (ch === '.') {
      classes += 1;
      i += 1;
      while (i < trimmed.length && /[A-Za-z0-9_-]/.test(trimmed[i])) i += 1;
      continue;
    }
    if (ch === '[') {
      classes += 1;
      let q = null;
      i += 1;
      while (i < trimmed.length) {
        if (q) {
          if (trimmed[i] === q && trimmed[i - 1] !== '\\') q = null;
        } else if (trimmed[i] === '"' || trimmed[i] === "'") {
          q = trimmed[i];
        } else if (trimmed[i] === ']') {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    if (ch === ':') {
      if (trimmed[i + 1] === ':') {
        types += 1;
        i += 2;
        while (i < trimmed.length && /[A-Za-z0-9_-]/.test(trimmed[i])) i += 1;
        continue;
      }
      i += 1;
      let name = '';
      while (i < trimmed.length && /[A-Za-z0-9_-]/.test(trimmed[i])) {
        name += trimmed[i];
        i += 1;
      }
      if (trimmed[i] === '(') {
        const { inner, endIdx } = readBalancedParen(trimmed, i);
        i = endIdx + 1;
        const lower = name.toLowerCase();
        if (lower === 'where') {
          continue;
        }
        if (lower === 'is' || lower === 'not' || lower === 'has') {
          const innerSpec = maxSpecificityOfList(inner);
          ids += innerSpec[0];
          classes += innerSpec[1];
          types += innerSpec[2];
          continue;
        }
        classes += 1;
        continue;
      }
      if (/^(before|after|first-line|first-letter)$/i.test(name)) {
        types += 1;
      } else {
        classes += 1;
      }
      continue;
    }
    if (/[A-Za-z_-]/.test(ch)) {
      types += 1;
      while (i < trimmed.length && /[A-Za-z0-9_-]/.test(trimmed[i])) i += 1;
      continue;
    }
    i += 1;
  }

  return [ids, classes, types];
}

export function resolveCascadeWinner(declarations, layerOrder = []) {
  if (!Array.isArray(declarations) || declarations.length === 0) {
    throw new Error('Minimal satu deklarasi CSS diperlukan untuk menentukan pemenang cascade.');
  }

  const totalLayers = layerOrder.length;
  const layerIdx = (layerName) => {
    if (!layerName) return null;
    const idx = layerOrder.indexOf(layerName);
    return idx === -1 ? totalLayers : idx;
  };

  const ranked = declarations.map((decl, index) => {
    const spec = calculateSpecificity(decl.selector);
    const order = decl.order ?? index;
    const isImportant = Boolean(decl.important);
    const lIdx = layerIdx(decl.layer ?? null);

    // CSS Cascade Level 5 priority bucket (higher wins):
    // 1: normal layered (sub-rank = layer index ascending -> later layer wins)
    // 2: normal unlayered
    // 3: important unlayered
    // 4: important layered (sub-rank = inverted layer index -> earlier layer wins!)
    let bucket;
    let layerRank = 0;
    if (!isImportant) {
      if (lIdx !== null) {
        bucket = 1;
        layerRank = lIdx;
      } else {
        bucket = 2;
      }
    } else if (lIdx !== null) {
      bucket = 4;
      layerRank = -lIdx;
    } else {
      bucket = 3;
    }

    return {
      ...decl,
      specificity: spec,
      order,
      bucket,
      layerRank,
    };
  });

  ranked.sort((a, b) => {
    if (a.bucket !== b.bucket) return b.bucket - a.bucket;
    if (a.layerRank !== b.layerRank) return b.layerRank - a.layerRank;
    const specCmp = compareSpecificity(a.specificity, b.specificity);
    if (specCmp !== 0) return -specCmp;
    return b.order - a.order;
  });

  return {
    winner: ranked[0],
    ranked,
  };
}

function relativeLuminance(hex) {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    throw new RangeError(`Warna hex tidak valid: ${hex}`);
  }
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const c = Number.parseInt(full.slice(offset, offset + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeContrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function validateThemeTokens(themes) {
  const results = {};
  let allPass = true;

  for (const [themeName, tokens] of Object.entries(themes)) {
    const textOnSurface = computeContrastRatio(tokens.textMain, tokens.bgSurface);
    const textOnPage = computeContrastRatio(tokens.textMain, tokens.bgPage);
    const accentContrast = computeContrastRatio(tokens.accentText, tokens.accentBg);
    const minRatio = Math.min(textOnSurface, textOnPage, accentContrast);
    const passesAA = minRatio >= 4.5;
    if (!passesAA) allPass = false;

    results[themeName] = {
      passesAA,
      ratios: {
        textOnSurface,
        textOnPage,
        accentContrast,
      },
    };
  }

  return { allPass, themes: results };
}

export function auditAnimationSafety(cssText) {
  const warnings = [];
  const keyframesRegex = /@keyframes\s+[A-Za-z0-9_-]+\s*\{((?:[^{}]|\{[^}]*\})*)\}/g;
  const nonCompositorProps = ['width', 'height', 'top', 'left', 'right', 'bottom', 'margin', 'padding', 'box-shadow'];

  let match;
  while ((match = keyframesRegex.exec(cssText)) !== null) {
    const body = match[1];
    for (const prop of nonCompositorProps) {
      const propRe = new RegExp(`\\b${prop}\\s*:`, 'i');
      if (propRe.test(body)) {
        warnings.push(`@keyframes menganimasikan properti pemicu layout/paint "${prop}"; ganti ke transform atau opacity.`);
      }
    }
  }

  const transitionBadRe =
    /transition(?:-property)?\s*:[^;]*\b(width|height|top|left|right|bottom|margin|padding|box-shadow|all)\b/gi;
  for (const m of cssText.matchAll(transitionBadRe)) {
    warnings.push(`Transition menyertakan "${m[1]}" yang berisiko memicu layout reflow atau paint berlebih; batasi ke transform dan opacity.`);
  }

  const usesMotion = /\b(animation(?:-name)?|transition)\s*:/i.test(cssText);
  const hasReducedMotionGuard = /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i.test(cssText);
  if (usesMotion && !hasReducedMotionGuard) {
    warnings.push('Ditemukan animasi/transisi tanpa aturan @media (prefers-reduced-motion: reduce).');
  }

  return {
    safe: warnings.length === 0,
    hasReducedMotionGuard,
    warnings,
  };
}
