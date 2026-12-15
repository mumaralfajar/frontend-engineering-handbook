// File: src/xss-guard.ts
const HTML_ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '/': '&#x2F;',
};

export function escapeHtmlText(raw: string): string {
  return raw.replace(/[&<>"'/]/g, (ch) => HTML_ENTITIES[ch] ?? ch);
}

export function sanitizeLinkHref(rawUrl: string): string {
  const normalized = rawUrl.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (normalized.length === 0) {
    return '#';
  }
  if (normalized.startsWith('/') && !/^\/[\\/]/.test(normalized)) {
    return normalized;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return '#';
  }

  return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '#';
}
