// File: src/motion-audit.mjs
export function auditAdaptiveAndMotionCss(cssText) {
  const issues = [];
  if (!/container-type:\s*inline-size/.test(cssText) || !/@container\s+/.test(cssText)) {
    issues.push('Wajib mendeklarasikan container-type: inline-size dan aturan @container.');
  }
  if (!/:has\(/.test(cssText)) {
    issues.push('Wajib menyertakan selector :has() untuk styling berbasis state turunan.');
  }
  if (/@keyframes\s+[A-Za-z0-9_-]+\s*\{(?:[^{}]|\{[^}]*\})*\b(top|left|right|bottom|width|height|margin|padding|box-shadow)\s*:/.test(cssText)) {
    issues.push('Hindari menganimasikan properti layout/paint (top/left/right/bottom/width/height/margin/padding/box-shadow).');
  }
  if (/transition(?:-property)?\s*:[^;]*\b(top|left|right|bottom|width|height|margin|padding|box-shadow|all)\b/.test(cssText)) {
    issues.push('Transition hanya boleh menarget transform atau opacity, bukan properti layout/paint atau all.');
  }
  if (!/@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/.test(cssText)) {
    issues.push('Harus menyertakan @media (prefers-reduced-motion: reduce) guard.');
  }
  return { ok: issues.length === 0, issues };
}
