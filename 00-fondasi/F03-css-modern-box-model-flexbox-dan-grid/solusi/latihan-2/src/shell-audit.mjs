// File: src/shell-audit.mjs
export function auditShellCss(cssText) {
  const issues = [];
  if (!/box-sizing:\s*border-box/.test(cssText)) {
    issues.push('Aturan global border-box belum ditemukan.');
  }
  if (!/min-height:\s*100vh[\s\S]*min-height:\s*100dvh/.test(cssText)) {
    issues.push('Harus menulis fallback min-height: 100vh sebelum 100dvh.');
  }
  if (!/grid-template-areas:/.test(cssText)) {
    issues.push('App shell harus memakai grid-template-areas.');
  }
  if (!/position:\s*sticky/.test(cssText)) {
    issues.push('Header shell harus menggunakan position: sticky.');
  }
  if (!/\.toolbar-title\s*\{[^}]*min-width:\s*0/.test(cssText)) {
    issues.push('Flex item judul panjang harus mengatur min-width: 0 agar elipsis bekerja.');
  }
  return { ok: issues.length === 0, issues };
}
