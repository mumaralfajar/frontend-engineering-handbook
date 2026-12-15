// File: src/llm-sanitizer.ts
import DOMPurify from 'dompurify';

export function sanitizeAiHtml(htmlFromLlm: string): string {
  return DOMPurify.sanitize(htmlFromLlm, {
    ALLOWED_TAGS: ['p', 'strong', 'code', 'ul', 'li', 'br'],
    ALLOWED_ATTR: [],
  });
}
