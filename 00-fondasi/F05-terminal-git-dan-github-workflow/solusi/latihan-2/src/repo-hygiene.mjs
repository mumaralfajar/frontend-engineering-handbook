// File: src/repo-hygiene.mjs
export function auditRepoConfigs({ gitignore, gitattributes }) {
  const issues = [];
  const giLines = gitignore.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim());
  const gaLines = gitattributes.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim());

  for (const required of ['node_modules/', '.env', 'dist/', '.next/']) {
    if (!giLines.includes(required) && !(required === '.env' && /^\/?\.env\.?\*$/.test(giLines.find((l) => /^\/?\.env\.?\*$/.test(l)) ?? ''))) {
      issues.push(`.gitignore belum memuat ${required}`);
    }
  }
  const wildcardIdx = giLines.findLastIndex((l) => /^\/?\.env\.?\*$/.test(l));
  const negIdx = giLines.findLastIndex((l) => l === '!.env.example');
  if (wildcardIdx !== -1 && negIdx < wildcardIdx) {
    issues.push('.gitignore memakai .env* tanpa !.env.example sesudahnya');
  }
  const autoLfIdx = gaLines.findLastIndex((l) => /^\*\s+.*text=auto\b/.test(l) && /\beol=lf\b/.test(l));
  const ps1Idx = gaLines.findLastIndex((l) => /^\*\.ps1\s+.*text\b/.test(l) && /\beol=crlf\b/.test(l));
  if (autoLfIdx === -1) {
    issues.push('.gitattributes membutuhkan "* text=auto eol=lf"');
  }
  if (ps1Idx === -1) {
    issues.push('.gitattributes membutuhkan "*.ps1 text eol=crlf"');
  } else if (autoLfIdx > ps1Idx) {
    issues.push('.gitattributes meletakkan "* text=auto eol=lf" setelah "*.ps1"');
  }

  return { ok: issues.length === 0, issues };
}

export function generateRecommendedConfigs() {
  return {
    gitignore: ['node_modules/', '.env', '.env.local', 'dist/', '.next/', ''].join('\n'),
    gitattributes: ['* text=auto eol=lf', '*.ps1 text eol=crlf', ''].join('\n'),
  };
}
