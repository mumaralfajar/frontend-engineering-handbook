// File: test/sanitize-prompt.test.ts
import { describe, expect, it } from 'vitest';
import { sanitizePromptOutput } from '../src/sanitize-prompt';

describe('M26 Latihan 2 · Sanitasi Prompt-Injection XSS', () => {
  it('menghapus script, iframe, event handler on*, dan skema javascript:', () => {
    const clean = sanitizePromptOutput(
      '<b>SOP</b><script>xss()</script><img src=1 onerror="x()"><a href="javascript:void(0)">Link</a>'
    );
    expect(clean).toContain('<b>SOP</b>');
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
  });
});
