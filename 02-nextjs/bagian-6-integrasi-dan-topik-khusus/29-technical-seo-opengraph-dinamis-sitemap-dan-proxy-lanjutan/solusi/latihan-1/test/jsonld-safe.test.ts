// File: test/jsonld-safe.test.ts
import { describe, expect, it } from 'vitest';
import { serializeSafeJsonLd } from '../src/jsonld-safe';

describe('Latihan 1 — Serialisasi JSON-LD Anti-XSS', () => {
  it('meng-escape tag HTML penutup script', () => {
    const out = serializeSafeJsonLd({ name: '</script><script>alert(1)' });
    expect(out).not.toContain('</script>');
    expect(out).toContain('\\u003c/script\\u003e');
  });
});
