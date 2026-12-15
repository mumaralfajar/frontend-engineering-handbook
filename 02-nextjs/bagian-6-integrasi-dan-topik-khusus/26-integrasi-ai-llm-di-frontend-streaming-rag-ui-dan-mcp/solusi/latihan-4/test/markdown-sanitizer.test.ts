// File: test/markdown-sanitizer.test.ts
import { describe, expect, it } from 'vitest';
import { sanitizeAiMarkdown } from '../src/markdown-sanitizer';

describe('Latihan 4 — Pembersih Markdown Anti-XSS', () => {
  it('menghapus script tag, inline event, dan skema javascript:', () => {
    const clean = sanitizeAiMarkdown(
      'Halo <script>alert(1)</script> [klik](javascript:void(0)) <img onerror="x()" src="a">'
    );
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('onerror=');
  });
});
