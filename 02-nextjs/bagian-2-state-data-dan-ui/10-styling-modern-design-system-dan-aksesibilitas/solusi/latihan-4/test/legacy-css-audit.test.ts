// File: test/legacy-css-audit.test.ts
import { describe, expect, it } from 'vitest';
import { detectLegacyCssInJsPatterns } from '../src/legacy-css-audit';

describe('Latihan 4 — Jembatan Legacy _document & CSS-in-JS', () => {
  it('mendeteksi ServerStyleSheet dan _document legacy', () => {
    const res = detectLegacyCssInJsPatterns('import { ServerStyleSheet } from "styled-components"; // _document');
    expect(res.length).toBe(2);
  });
});
