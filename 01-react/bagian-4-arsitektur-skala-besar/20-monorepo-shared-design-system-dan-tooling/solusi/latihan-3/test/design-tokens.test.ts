// File: test/design-tokens.test.ts
import { describe, expect, it } from 'vitest';
import { buttonVariants, createDesignTokenCss } from '../src/design-tokens.ts';

describe('Latihan 3 · createDesignTokenCss & cva', () => {
  it('membangkitkan CSS custom properties dan varian tombol', () => {
    const css = createDesignTokenCss({ 'surface-bg': '#ffffff', 'accent-fg': '#0f172a' });
    expect(css).toContain('--surface-bg: #ffffff;');
    expect(buttonVariants({ intent: 'secondary' })).toContain('bg-slate-200');
  });
});
