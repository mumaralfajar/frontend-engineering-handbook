// File: test/semantic-page.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HTML = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'page.html'),
  'utf8',
);

describe('Latihan 1 · Refaktor Div Soup ke Landmark Semantik', () => {
  it('memiliki skip link dan tepat satu landmark main, header, nav, footer', () => {
    assert.match(HTML, /<a\s+href="#konten-utama">/);
    assert.equal([...HTML.matchAll(/<main\b/gi)].length, 1);
    assert.equal([...HTML.matchAll(/<header\b/gi)].length, 1);
    assert.equal([...HTML.matchAll(/<nav\b[^>]*aria-label=/gi)].length, 1);
    assert.equal([...HTML.matchAll(/<footer\b/gi)].length, 1);
  });

  it('urutan heading h1 -> h2 -> h3 tidak melompati level', () => {
    const levels = [...HTML.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
    assert.deepEqual(levels, [1, 2, 3]);
  });
});
