// File: test/accessible-form.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FORM_HTML = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'form.html'),
  'utf8',
);

describe('Latihan 2 · Form Aksesibel', () => {
  it('mengelompokkan field dengan fieldset/legend dan menghubungkan label, autocomplete, serta error', () => {
    assert.match(FORM_HTML, /<fieldset>[\s\S]*<legend>/i);
    assert.match(FORM_HTML, /<label\s+for="recipient-name">/i);
    assert.match(FORM_HTML, /autocomplete="name"/i);
    assert.match(FORM_HTML, /aria-invalid="true"/i);
    assert.match(FORM_HTML, /aria-describedby="recipient-name-err"/i);
    assert.match(FORM_HTML, /id="recipient-name-err"\s+role="alert"/i);
  });

  it('menyertakan tombol submit eksplisit dan live region status polite', () => {
    assert.match(FORM_HTML, /<button\s+type="submit">/i);
    assert.match(FORM_HTML, /role="status"\s+aria-live="polite"/i);
  });
});
