// File: src/crp-auditor.mjs

/**
 * Mengaudit dokumen HTML sederhana untuk menemukan pola pemblokiran Critical Rendering Path.
 */
export function auditCriticalRenderingPath(html) {
  const findings = [];
  const headMatch = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  const headHtml = headMatch ? headMatch[1] : html;

  const headScripts = [...headHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  let seenRenderBlockingCss = false;

  for (const tag of headHtml.matchAll(/<(link|script)\b([^>]*)>/gi)) {
    const tagName = tag[1].toLowerCase();
    const attrs = tag[2];

    if (tagName === 'link' && /\brel=["']stylesheet["']/i.test(attrs)) {
      const isPrintOnly = /\bmedia=["']print["']/i.test(attrs);
      if (!isPrintOnly) {
        seenRenderBlockingCss = true;
      }
    }

    if (tagName === 'script') {
      const hasSrc = /\bsrc=/i.test(attrs);
      const hasDefer = /\bdefer\b/i.test(attrs);
      const hasAsync = /\basync\b/i.test(attrs);
      const isModule = /\btype=["']module["']/i.test(attrs);

      if (hasSrc && !hasDefer && !hasAsync && !isModule) {
        findings.push({
          code: 'PARSER_BLOCKING_SCRIPT',
          message: 'Script eksternal di <head> tanpa defer, async, atau type="module" memblokir parsing HTML.',
        });
      }
      if (!hasSrc && seenRenderBlockingCss) {
        const typeMatch = attrs.match(/\btype=["']([^"']+)["']/i);
        const scriptType = typeMatch ? typeMatch[1].toLowerCase() : '';
        const isNonExecutableData =
          scriptType === 'application/ld+json' ||
          scriptType === 'application/json' ||
          scriptType === 'importmap' ||
          scriptType === 'speculationrules';
        if (!isNonExecutableData) {
          findings.push({
            code: 'INLINE_SCRIPT_AFTER_CSS',
            message: 'Inline script setelah stylesheet di <head> menunggu CSSOM selesai sebelum dieksekusi.',
          });
        }
      }
    }
  }

  return {
    ok: findings.length === 0,
    headScriptCount: headScripts.length,
    findings,
  };
}
