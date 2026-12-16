// File: test/technical-seo.test.ts
import { describe, expect, it } from 'vitest';
import robots from '../src/app/robots';
import sitemap from '../src/app/sitemap';
import {
  assignAbBucketHeader,
  buildProductJsonLd,
  resolveCanonicalRedirect,
  serializeSafeJsonLd,
} from '../src/lib/seo-schema';

describe('Modul 29 — Technical SEO, OpenGraph & Proxy Lanjutan', () => {
  it('menyerialisasi JSON-LD dengan aman dari injeksi </script>', () => {
    const jsonLd = buildProductJsonLd({
      slug: 'test',
      name: 'Kopi </script><script>alert(1)</script>',
      description: 'Aman',
      priceIdr: 50000,
    });
    const serialized = serializeSafeJsonLd(jsonLd);
    expect(serialized).not.toContain('</script>');
    expect(serialized).toContain('\\u003c/script\\u003e');
  });

  it('menghasilkan sitemap.xml dan robots.txt yang mengecualikan rute privat', () => {
    const entries = sitemap();
    expect(entries.some((e) => e.url.endsWith('/products/kopi-gayo'))).toBe(true);

    const rb = robots();
    const rules = Array.isArray(rb.rules) ? rb.rules[0] : rb.rules;
    expect(rules?.disallow).toContain('/checkout');
    expect(rules?.disallow).toContain('/account');
  });

  it('menentukan canonical redirect 308 dan bucket A/B deterministik', () => {
    expect(resolveCanonicalRedirect('/products/')).toBe('/products');
    expect(resolveCanonicalRedirect('/')).toBeNull();
    expect(assignAbBucketHeader('vis-42')).toBe(assignAbBucketHeader('vis-42'));
  });
});
