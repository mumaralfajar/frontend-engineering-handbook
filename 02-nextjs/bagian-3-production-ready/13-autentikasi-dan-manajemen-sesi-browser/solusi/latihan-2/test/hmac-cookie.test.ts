// File: test/hmac-cookie.test.ts
import { describe, expect, it } from 'vitest';
import { signPayload, verifyPayload } from '../src/hmac-cookie';

describe('Latihan 2 — HMAC Cookie Signer', () => {
  it('menolak token kedaluwarsa dan token yang dimodifikasi', () => {
    const token = signPayload({ sub: 'u-1', exp: 2000 }, 's3cr3t');
    expect(verifyPayload(token, 's3cr3t', 1000)?.sub).toBe('u-1');
    expect(verifyPayload(token, 's3cr3t', 3000)).toBeNull();
    expect(verifyPayload(`${token}x`, 's3cr3t', 1000)).toBeNull();
  });
});
