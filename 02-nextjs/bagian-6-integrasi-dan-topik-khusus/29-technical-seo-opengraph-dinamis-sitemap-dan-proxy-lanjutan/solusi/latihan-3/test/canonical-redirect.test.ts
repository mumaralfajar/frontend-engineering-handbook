// File: test/canonical-redirect.test.ts
import { describe, expect, it } from 'vitest';
import { resolveCanonicalRedirect } from '../src/canonical-redirect';

describe('Latihan 3 — Canonical Redirect SEO-Safe', () => {
  it('menghapus trailing slash selain root path', () => {
    expect(resolveCanonicalRedirect('/products/')).toBe('/products');
    expect(resolveCanonicalRedirect('/')).toBeNull();
  });
});
