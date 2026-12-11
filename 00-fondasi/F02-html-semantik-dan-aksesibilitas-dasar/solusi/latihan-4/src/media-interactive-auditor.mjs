// File: src/media-interactive-auditor.mjs

/**
 * Memeriksa elemen interaktif dan media dari sisi aksesibilitas dasar.
 */
export function auditInteractiveAndMedia(html) {
  const issues = [];

  if (/<(div|span)\b[^>]*\bonclick=/i.test(html)) {
    issues.push('NON_SEMANTIC_BUTTON: jangan memakai onclick pada <div>/<span>.');
  }

  for (const formMatch of html.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/gi)) {
    for (const btnMatch of formMatch[1].matchAll(/<button\b([^>]*)>/gi)) {
      if (!/\btype=["'](button|submit|reset)["']/i.test(btnMatch[1])) {
        issues.push('BUTTON_MISSING_TYPE: <button> di dalam <form> wajib menyertakan atribut type.');
      }
    }
  }

  for (const imgMatch of html.matchAll(/<img\b([^>]*)>/gi)) {
    if (!/\balt=/i.test(imgMatch[1])) {
      issues.push('IMG_MISSING_ALT: <img> wajib memiliki atribut alt.');
    }
  }

  for (const svgMatch of html.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/gi)) {
    const attrs = svgMatch[1];
    const inner = svgMatch[2];
    const hidden = /\baria-hidden=["']true["']/i.test(attrs);
    const hasName = /\b(aria-label|aria-labelledby)=/i.test(attrs) || /<title\b/i.test(inner);
    if (!hidden && !hasName) {
      issues.push('SVG_MISSING_A11Y: <svg> dekoratif butuh aria-hidden="true", atau beri aria-label/<title>.');
    }
  }

  return { ok: issues.length === 0, issues };
}
