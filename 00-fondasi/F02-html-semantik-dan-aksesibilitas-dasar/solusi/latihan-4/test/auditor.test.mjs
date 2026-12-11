// File: test/auditor.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { auditInteractiveAndMedia } from '../src/media-interactive-auditor.mjs';

describe('Latihan 4 · Auditor Kontrol Interaktif dan Media', () => {
  it('menangkap div onclick, button tanpa type di form, img tanpa alt, dan svg tanpa label/aria-hidden', () => {
    const bad = `
      <div onclick="hapus()">Hapus</div>
      <form><button>Batal</button></form>
      <img src="/produk.webp">
      <svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>
    `;
    const res = auditInteractiveAndMedia(bad);
    assert.equal(res.ok, false);
    assert.equal(res.issues.length, 4);
  });

  it('meloloskan elemen button dan media semantik yang benar', () => {
    const good = `
      <form>
        <button type="button"><svg aria-hidden="true" viewBox="0 0 24 24"></svg>Tutup</button>
        <button type="submit">Simpan</button>
      </form>
      <img src="/produk.webp" alt="Kopi Arabika Gayo 250 gram">
      <svg aria-label="Status terverifikasi" viewBox="0 0 24 24"></svg>
    `;
    const res = auditInteractiveAndMedia(good);
    assert.equal(res.ok, true, JSON.stringify(res.issues));
  });
});
