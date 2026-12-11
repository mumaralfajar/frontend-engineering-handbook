// File: test/css-architecture.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditAnimationSafety,
  calculateSpecificity,
  compareSpecificity,
  computeContrastRatio,
  resolveCascadeWinner,
  validateThemeTokens,
} from '../src/cascade-engine.mjs';
import { createArchitectureServer } from '../src/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('calculateSpecificity menghitung selector klasik dan :where(), :is(), :has() sesuai CSS Selectors 4', () => {
  assert.deepEqual(calculateSpecificity('*'), [0, 0, 0]);
  assert.deepEqual(calculateSpecificity('ul > li.active a::after'), [0, 1, 4]);
  assert.deepEqual(calculateSpecificity('#header .nav[data-open="true"]:hover'), [1, 3, 0]);
  assert.deepEqual(calculateSpecificity('.btn:where(#ignored, .also-zero)'), [0, 1, 0]);
  assert.deepEqual(calculateSpecificity('.card:is(article, #hero-card)'), [1, 1, 0]);
  assert.deepEqual(calculateSpecificity('.field:has(> input:invalid)'), [0, 2, 1]);
  assert.equal(compareSpecificity([0, 2, 0], [0, 1, 4]), 1);
});

test('resolveCascadeWinner memastikan layer berikutnya mengalahkan specificity tinggi di layer sebelumnya', () => {
  const { winner } = resolveCascadeWinner(
    [
      { selector: '#main .btn.btn-primary', layer: 'components', value: '#0f766e' },
      { selector: '.u-danger', layer: 'utilities', value: '#b91c1c' },
    ],
    ['reset', 'tokens', 'base', 'components', 'utilities'],
  );

  assert.equal(winner.selector, '.u-danger');
  assert.equal(winner.layer, 'utilities');
});

test('resolveCascadeWinner menerapkan unlayered menang atas layer normal DAN inversi !important pada @layer', () => {
  const normalWin = resolveCascadeWinner(
    [
      { selector: '.u-danger', layer: 'utilities', value: 'red' },
      { selector: 'button', layer: null, value: 'blue' },
    ],
    ['reset', 'components', 'utilities'],
  );
  assert.equal(normalWin.winner.layer, null);

  const importantWin = resolveCascadeWinner(
    [
      { selector: '.btn', layer: 'reset', important: true, value: 'none' },
      { selector: '#app .btn', layer: 'utilities', important: true, value: 'block' },
      { selector: '#root', layer: null, important: true, value: 'inline' },
    ],
    ['reset', 'components', 'utilities'],
  );
  assert.equal(importantWin.winner.layer, 'reset');
  assert.equal(importantWin.winner.value, 'none');
});

test('validateThemeTokens mengonfirmasi pasangan token Light & Dark lolos kontras WCAG AA 4.5:1', () => {
  assert.equal(computeContrastRatio('#0f172a', '#ffffff') >= 4.5, true);
  const report = validateThemeTokens({
    light: {
      bgPage: '#f8fafc',
      bgSurface: '#ffffff',
      textMain: '#0f172a',
      accentBg: '#0f766e',
      accentText: '#ffffff',
    },
    dark: {
      bgPage: '#0f172a',
      bgSurface: '#1e293b',
      textMain: '#f1f5f9',
      accentBg: '#2dd4bf',
      accentText: '#0f172a',
    },
  });
  assert.equal(report.allPass, true);
  assert.equal(report.themes.light.passesAA, true);
  assert.equal(report.themes.dark.passesAA, true);
});

test('validateThemeTokens menggagalkan token tema dengan kontras di bawah 4.5:1', () => {
  const report = validateThemeTokens({
    light: {
      bgPage: '#ffffff',
      bgSurface: '#ffffff',
      textMain: '#94a3b8',
      accentBg: '#0f766e',
      accentText: '#ffffff',
    },
  });
  assert.equal(report.allPass, false);
});

test('auditAnimationSafety mendeteksi animasi non-compositor dan absennya prefers-reduced-motion', () => {
  const bad = `
    @keyframes slide { from { left: 0px; width: 100px; } to { left: 80px; width: 200px; } }
    .box { animation: slide 300ms ease; }
  `;
  const badReport = auditAnimationSafety(bad);
  assert.equal(badReport.safe, false);
  assert.equal(badReport.hasReducedMotionGuard, false);
  assert.ok(badReport.warnings.length >= 3);
});

test('architecture.css produksi pada kode/ lolos audit keamanan animasi dan memuat @layer, @container, serta :has()', async () => {
  const css = await fs.readFile(path.join(__dirname, '..', 'public', 'architecture.css'), 'utf8');
  assert.match(css, /^@layer reset, tokens, base, components, utilities;/m);
  assert.match(css, /@container profile-slot \(min-width: 34rem\)/);
  assert.match(css, /:has\(input:checked\)/);
  assert.equal(css.includes('!important'), false);

  const report = auditAnimationSafety(css);
  assert.equal(report.safe, true);
  assert.equal(report.hasReducedMotionGuard, true);
});

test('server F04 melayani health check, berkas statis, dan API kalkulator specificity', async (t) => {
  const server = createArchitectureServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const health = await (await fetch(`${baseUrl}/health`)).json();
  assert.equal(health.module, 'F04');

  const specRes = await fetch(
    `${baseUrl}/api/specificity?selector=${encodeURIComponent('#app .card:where(.x):has(> .badge)')}`,
  );
  assert.equal(specRes.status, 200);
  const specData = await specRes.json();
  assert.deepEqual(specData.specificity, [1, 2, 0]);
  assert.equal(specData.winnerLayer, 'utilities');

  const jsRes = await fetch(`${baseUrl}/theme.js`);
  assert.equal(jsRes.status, 200);
  assert.match(jsRes.headers.get('content-type'), /text\/javascript/);

  const badSpec = await fetch(`${baseUrl}/api/specificity?selector=${encodeURIComponent('#app:has(.broken')}`);
  assert.equal(badSpec.status, 400);
});

test('selector :where() mereset specificity ID kompleks menjadi [0,0,0] sehingga tag button menang', () => {
  const zeroSpec = calculateSpecificity(':where(#app .sidebar .btn.primary)');
  const tagSpec = calculateSpecificity('button');
  assert.deepEqual(zeroSpec, [0, 0, 0]);
  assert.equal(compareSpecificity(tagSpec, zeroSpec), 1);
});

test('selector list dan :not() mengambil specificity argumen tertinggi per spesifikasi Selectors 4', () => {
  assert.deepEqual(calculateSpecificity('.btn:not(#legacy, .ghost)'), [1, 1, 0]);
  assert.deepEqual(calculateSpecificity('.a, #b .c'), [1, 1, 0]);
});

test('auditAnimationSafety menangkap transition: all dan animasi box-shadow di @keyframes', () => {
  const css = `
    @keyframes pulse { from { box-shadow: none; } to { box-shadow: 0 0 8px black; } /* end */ }
    .card { transition: box-shadow 200ms ease, all 200ms ease; animation: pulse 1s infinite; }
    @media (prefers-reduced-motion: reduce) { .card { animation: none; transition: none; } }
  `;
  const report = auditAnimationSafety(css);
  assert.equal(report.safe, false);
  assert.ok(report.warnings.some((w) => w.includes('box-shadow')));
  assert.ok(report.warnings.some((w) => w.includes('"all"')));
});

test('resolveCascadeWinner menangani selector bertarung dalam layer yang sama via specificity lalu source order', () => {
  const { winner } = resolveCascadeWinner(
    [
      { selector: '.card .title', layer: 'components', value: 'gray', order: 1 },
      { selector: '#root .card .title', layer: 'components', value: 'teal', order: 0 },
    ],
    ['components'],
  );
  assert.equal(winner.value, 'teal');
});
