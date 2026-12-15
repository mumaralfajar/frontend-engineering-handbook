// File: test/shared-cookie-check.test.ts
import { describe, expect, it } from 'vitest';
import { isValidSharedZoneCookie } from '../src/shared-cookie-check';

describe('Latihan 3 — Cookie Sesi Lintas Zone', () => {
  it('memvalidasi atribut HttpOnly, SameSite=Lax, dan Path=/', () => {
    expect(isValidSharedZoneCookie('sid=x; Domain=.nusamarket.test; HttpOnly; SameSite=Lax; Path=/')).toBe(true);
    expect(isValidSharedZoneCookie('sid=x; Path=/')).toBe(false);
  });
});
