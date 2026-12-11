// File: src/layer-audit.mjs
export function auditLayeredCss(cssText) {
  const issues = [];
  if (cssText.includes('!important')) {
    issues.push('Stylesheet masih memakai !important.');
  }
  const orderMatch = cssText.match(/@layer\s+([^;]+);/);
  if (!orderMatch) {
    issues.push('Deklarasi urutan @layer di awal berkas tidak ditemukan.');
  } else {
    const declared = orderMatch[1].split(',').map((s) => s.trim());
    const expected = ['reset', 'tokens', 'base', 'components', 'utilities'];
    if (JSON.stringify(declared) !== JSON.stringify(expected)) {
      issues.push(`Urutan @layer tidak sesuai standar: ${declared.join(', ')}`);
    }
  }
  return { ok: issues.length === 0, issues };
}
