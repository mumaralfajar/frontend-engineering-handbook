// File: test/cache-safety-audit.test.ts
import { describe, expect, it } from 'vitest';
import { assertSafeCacheHeaders } from '../src/cache-safety-audit';

describe('Latihan 4 — Audit Keamanan Cache-Control vs Set-Cookie', () => {
  it('menolak respons dengan Set-Cookie dan Cache-Control public', () => {
    expect(() =>
      assertSafeCacheHeaders({
        'Set-Cookie': 'nm_session=abc; HttpOnly',
        'Cache-Control': 'public, s-maxage=60',
      })
    ).toThrow(/cache poisoning/i);

    expect(() =>
      assertSafeCacheHeaders({
        'Set-Cookie': 'nm_session=abc; HttpOnly',
        'Cache-Control': 'private, no-store',
      })
    ).not.toThrow();
  });
});
