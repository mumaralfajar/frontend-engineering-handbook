// File: test/wcag-contrast.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio, meetsWcagAA } from '../src/wcag-contrast.mjs';

describe('Latihan 3 · Pemeriksa Kontras WCAG 2.2 AA', () => {
  it('menerima format #RGB pendek maupun #RRGGBB penuh', () => {
    assert.equal(Number(contrastRatio('#000', '#ffffff').toFixed(2)), 21);
  });

  it('mengharuskan >= 4.5 untuk teks normal dan >= 3.0 untuk large text', () => {
    // Abu-abu #767676 di atas putih memiliki rasio ~4.54 -> lulus normal
    assert.equal(meetsWcagAA('#767676', '#ffffff').passes, true);
    // Abu-abu #94a3b8 di atas putih ~2.56 -> gagal normal dan gagal large
    assert.equal(meetsWcagAA('#94a3b8', '#ffffff').passes, false);
    // Merah #dc2626 di atas putih (~4.83 -> lulus); oranye #ea580c (~3.56 -> gagal normal, lulus large)
    assert.equal(meetsWcagAA('#ea580c', '#ffffff').passes, false);
    assert.equal(meetsWcagAA('#ea580c', '#ffffff', { largeText: true }).passes, true);
  });
});
