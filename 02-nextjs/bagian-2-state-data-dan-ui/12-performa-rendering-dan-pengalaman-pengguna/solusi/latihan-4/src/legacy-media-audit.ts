// File: src/legacy-media-audit.ts
export function auditLegacyMediaMarkup(markup: string): string[] {
  const issues: string[] = [];
  if (/<img\b(?![^>]*width=)/i.test(markup)) {
    issues.push('Ganti <img> tanpa dimensi dengan next/image ber-width dan height.');
  }
  if (/<script\b[^>]*src=/i.test(markup)) {
    issues.push('Ganti <script src> sinkron dengan next/script strategy="afterInteractive".');
  }
  return issues;
}
