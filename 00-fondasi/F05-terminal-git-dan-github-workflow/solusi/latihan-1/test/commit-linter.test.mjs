// File: test/commit-linter.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { determineReleaseBump, lintCommitMessage } from '../src/commit-linter.mjs';

test('lintCommitMessage membedakan major, minor, patch, dan none termasuk footer BREAKING CHANGE:', () => {
  assert.equal(lintCommitMessage('feat(cart): tambah diskon').bump, 'minor');
  assert.equal(lintCommitMessage('fix(api): cegah race timeout').bump, 'patch');
  assert.equal(lintCommitMessage('docs: rapikan daftar prasyarat').bump, 'none');
  assert.equal(lintCommitMessage('feat!: ubah token sesi').bump, 'major');
  assert.equal(
    lintCommitMessage('feat(auth): perbarui skema sesi\n\nBREAKING CHANGE: hapus field legacy').bump,
    'major',
  );
  assert.equal(lintCommitMessage('feat:    ').valid, false);
  assert.equal(lintCommitMessage('fix: ' + 'x'.repeat(70)).valid, false);
});

test('determineReleaseBump memilih bump tertinggi dari daftar commit valid dan menolak commit invalid', () => {
  assert.equal(
    determineReleaseBump(['docs: perbarui readme', 'fix: perbaiki typo', 'feat: halaman profil']),
    'minor',
  );
  assert.throws(() => determineReleaseBump(['fix: oke', 'pesan acak']), Error);
});
