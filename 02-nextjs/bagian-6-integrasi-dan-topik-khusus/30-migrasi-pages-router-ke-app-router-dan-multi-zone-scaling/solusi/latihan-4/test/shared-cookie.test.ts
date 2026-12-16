// File: test/shared-cookie.test.ts
import { describe, expect, it } from 'vitest';
import { buildSharedSessionCookieHeader } from '../src/shared-cookie';

describe('Latihan 4 — Header Cookie Sesi Lintas Zona', () => {
  it('menyertakan Domain=.nusamarket.test, HttpOnly, dan SameSite=Lax', () => {
    const cookie = buildSharedSessionCookieHeader('tok-123');
    expect(cookie).toContain('Domain=.nusamarket.test');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
  });
});
