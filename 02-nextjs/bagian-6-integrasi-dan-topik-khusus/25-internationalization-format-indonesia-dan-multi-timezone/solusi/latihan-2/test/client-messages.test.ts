// File: test/client-messages.test.ts
import { describe, expect, it } from 'vitest';
import { pickClientMessages } from '../src/client-messages';

describe('Latihan 2 — Pemilih Kamus Client', () => {
  it('hanya menyertakan kunci yang diizinkan', () => {
    const picked = pickClientMessages(
      { 'nav.home': 'Beranda', 'server.policy': 'Internal panjang' },
      ['nav.home']
    );
    expect(picked).toEqual({ 'nav.home': 'Beranda' });
  });
});
