// File: test/a11y.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditHtmlAccessibility,
  contrastRatio,
  meetsWcagAA,
  relativeLuminance,
} from '../src/a11y-checker.mjs';

const PUBLIC_HTML = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'index.html'),
  'utf8',
);

describe('Auditor semantik HTML public/index.html', () => {
  it('halaman lab F02 lulus seluruh pemeriksaan semantik dan aksesibilitas statis', () => {
    const report = auditHtmlAccessibility(PUBLIC_HTML);
    assert.equal(report.ok, true, JSON.stringify(report.errors));
    assert.equal(report.errors.length, 0);
  });

  it('menolak div onclick, lompatan heading h1 -> h3, dan input tanpa label', () => {
    const bad = `
      <!doctype html>
      <html>
        <body>
          <h1>Judul</h1>
          <h3>Subjudul melompat</h3>
          <div onclick="submit()">Kirim</div>
          <input id="email" type="email" />
          <img src="/hero.png" />
        </body>
      </html>
    `;
    const report = auditHtmlAccessibility(bad);
    assert.equal(report.ok, false);
    const codes = report.errors.map((e) => e.code);
    assert.ok(codes.includes('MISSING_LANG'));
    assert.ok(codes.includes('INVALID_MAIN_LANDMARK'));
    assert.ok(codes.includes('MISSING_SKIP_LINK'));
    assert.ok(codes.includes('SKIPPED_HEADING_LEVEL'));
    assert.ok(codes.includes('NON_SEMANTIC_CLICKABLE'));
    assert.ok(codes.includes('UNLABELED_CONTROL'));
    assert.ok(codes.includes('MISSING_IMG_ALT'));
  });

  it('menolak tabindex positif yang mengacaukan urutan Tab', () => {
    const html = `
      <!doctype html>
      <html lang="id">
        <body>
          <a href="#main">Lewati</a>
          <main id="main"><h1>Ok</h1><button tabindex="3" type="button">Aksi</button></main>
        </body>
      </html>
    `;
    const report = auditHtmlAccessibility(html);
    assert.equal(report.ok, false);
    assert.ok(report.errors.some((e) => e.code === 'POSITIVE_TABINDEX'));
  });
});

describe('Perhitungan kontras WCAG 2.2 AA', () => {
  it('menghitung luminance hitam = 0 dan putih = 1 serta rasio 21:1', () => {
    assert.equal(relativeLuminance('#000000'), 0);
    assert.equal(relativeLuminance('#ffffff'), 1);
    assert.equal(Number(contrastRatio('#000000', '#ffffff').toFixed(2)), 21);
  });

  it('meloloskan pasangan warna styles.css dan menolak teks abu-abu pudar', () => {
    assert.equal(meetsWcagAA('#0f172a', '#ffffff').passes, true);
    assert.equal(meetsWcagAA('#ffffff', '#1d4ed8').passes, true);
    assert.equal(meetsWcagAA('#b91c1c', '#ffffff').passes, true);
    assert.equal(meetsWcagAA('#94a3b8', '#ffffff').passes, false);
    // Large text memakai ambang lebih rendah 3.0
    assert.equal(meetsWcagAA('#767676', '#ffffff', { largeText: true }).passes, true);
  });
});
