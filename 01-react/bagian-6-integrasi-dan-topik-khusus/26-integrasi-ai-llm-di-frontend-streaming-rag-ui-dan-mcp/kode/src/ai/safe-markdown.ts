// File: src/ai/safe-markdown.ts
import DOMPurify from 'dompurify';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderSafeLlmMarkdown(markdown: string): string {
  const withInline = markdown
    .split('\n')
    .map((line) => {
      const escaped = escapeHtml(line);
      return escaped
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code>$1</code>');
    })
    .join('<br />');

  return DOMPurify.sanitize(withInline, {
    ALLOWED_TAGS: ['strong', 'code', 'br', 'p'],
    ALLOWED_ATTR: [],
  });
}

export function sanitizeRawHtmlFragment(rawHtml: string): string {
  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS: ['p', 'strong', 'em', 'code', 'ul', 'li', 'br'],
    ALLOWED_ATTR: [],
  });
}
