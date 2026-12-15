// File: src/safe-rich-note.tsx
import DOMPurify from 'dompurify';

export function SafeRichNote({ html }: { html: string }) {
  const sanitized = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'strong', 'em', 'b', 'i'],
    ALLOWED_ATTR: [],
  });
  return <div data-testid="safe-note" dangerouslySetInnerHTML={{ __html: sanitized }} />;
}
