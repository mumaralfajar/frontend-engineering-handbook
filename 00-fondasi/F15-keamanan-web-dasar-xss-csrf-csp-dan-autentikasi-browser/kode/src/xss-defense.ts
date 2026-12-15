// File: src/xss-defense.ts
const HTML_ESCAPE_MAP: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '/': '&#x2F;',
};

export function escapeHtml(raw: string): string {
  return raw.replace(/[&<>"'/]/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

export function sanitizeSafeUrl(rawUrl: string): string {
  const cleaned = rawUrl.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (cleaned.length === 0) {
    return '#';
  }
  if (cleaned.startsWith('/') && !/^\/[\\/]/.test(cleaned)) {
    return cleaned;
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return '#';
  }

  if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
    return parsed.href;
  }
  return '#';
}

const UNSAFE_SINK_PATTERNS: ReadonlyArray<{ readonly label: string; readonly regex: RegExp }> = [
  { label: 'innerHTML assignment', regex: /\.innerHTML\s*=/ },
  { label: 'outerHTML assignment', regex: /\.outerHTML\s*=/ },
  { label: 'insertAdjacentHTML', regex: /\.insertAdjacentHTML\s*\(/ },
  { label: 'document.write', regex: /document\.write(?:ln)?\s*\(/ },
  { label: 'eval / new Function', regex: /\beval\s*\(|new\s+Function\s*\(/ },
];

export function auditUnsafeDomPatterns(sourceCode: string): string[] {
  return UNSAFE_SINK_PATTERNS.filter((rule) => rule.regex.test(sourceCode)).map(
    (rule) => rule.label,
  );
}
