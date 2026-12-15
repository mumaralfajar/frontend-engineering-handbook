// File: test/llm-sanitizer.test.ts
import { describe, expect, it } from 'vitest';
import { sanitizeAiHtml } from '../src/llm-sanitizer.ts';

describe('Latihan 3 — Sanitasi Output Markdown/HTML LLM', () => {
  it('menghapus tag script dan atribut event handler dari respons LLM', () => {
    const dirty = '<p><strong>Slot 09.30</strong></p><a href="javascript:alert(1)" onclick="x()">klik</a>';
    const clean = sanitizeAiHtml(dirty);
    expect(clean).toContain('<strong>Slot 09.30</strong>');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('onclick');
  });
});
