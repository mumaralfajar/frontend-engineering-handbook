// File: test/git-workflow.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseConventionalCommit } from '../src/conventional-commit.mjs';
import {
  auditGitAttributes,
  auditGitIgnore,
  inspectConflictMarkers,
  normalizeCrossPlatformPath,
} from '../src/git-hygiene.mjs';
import { runGitSandboxSimulation } from '../src/git-sandbox.mjs';

test('parseConventionalCommit mengenali tipe, scope, breaking bang, dan menghitung semver bump', () => {
  const feat = parseConventionalCommit('feat(auth): tambah refresh token otomatis');
  assert.equal(feat.valid, true);
  assert.equal(feat.type, 'feat');
  assert.equal(feat.scope, 'auth');
  assert.equal(feat.bump, 'minor');

  const breakingBang = parseConventionalCommit('refactor(api)!: ubah skema payload login');
  assert.equal(breakingBang.valid, true);
  assert.equal(breakingBang.breaking, true);
  assert.equal(breakingBang.bump, 'major');

  const breakingFooter = parseConventionalCommit('fix(router): perbaiki redirect\n\nBREAKING CHANGE: hapus query v1');
  assert.equal(breakingFooter.valid, true);
  assert.equal(breakingFooter.bump, 'major');

  const docs = parseConventionalCommit('docs: perbarui panduan setup windows');
  assert.equal(docs.bump, 'none');
});

test('parseConventionalCommit menolak pesan tidak valid atau subjek > 72 karakter', () => {
  assert.equal(parseConventionalCommit('').valid, false);
  assert.equal(parseConventionalCommit('update kode lagi').valid, false);
  assert.equal(parseConventionalCommit('feature: tipe salah').valid, false);
  assert.equal(parseConventionalCommit('fix: ' + 'a'.repeat(70)).valid, false);
});

test('auditGitAttributes mensyaratkan default LF serta pengecualian CRLF untuk skrip .ps1 dan menolak urutan terbalik', () => {
  const good = '* text=auto eol=lf\n*.ps1 text eol=crlf\n';
  assert.deepEqual(auditGitAttributes(good), {
    ok: true,
    hasAutoLf: true,
    hasPs1Crlf: true,
    issues: [],
  });

  const reversed = '*.ps1 text eol=crlf\n* text=auto eol=lf\n';
  assert.equal(auditGitAttributes(reversed).ok, false);

  const missingPs1 = '* text=auto eol=lf\n';
  const badRes = auditGitAttributes(missingPs1);
  assert.equal(badRes.ok, false);
  assert.equal(badRes.hasPs1Crlf, false);
});

test('auditGitIgnore mendeteksi pola wajib frontend dan jebakan blokir .env.example', () => {
  const good = 'node_modules/\n.env\n.env.local\ndist/\n.next/\n';
  assert.deepEqual(auditGitIgnore(good), { ok: true, missing: [], warnings: [] });

  const dangerousWildcard = 'node_modules/\n.env*\ndist/\n.next/\n';
  const warnRes = auditGitIgnore(dangerousWildcard);
  assert.equal(warnRes.ok, false);
  assert.ok(warnRes.warnings[0].includes('.env.example'));
});

test('inspectConflictMarkers menemukan posisi start, pemisah, akhir konflik, serta penanda tidak lengkap', () => {
  const text = [
    'const api = 1;',
    '<<<<<<< HEAD',
    'const timeout = 3000;',
    '=======',
    'const timeout = 5000;',
    '>>>>>>> feat/timeout',
  ].join('\n');

  const report = inspectConflictMarkers(text);
  assert.equal(report.hasConflicts, true);
  assert.equal(report.unclosedMarker, false);
  assert.equal(report.conflicts[0].startLine, 2);
  assert.equal(report.conflicts[0].separatorLine, 4);
  assert.equal(report.conflicts[0].endLine, 6);

  const broken = '<<<<<<< HEAD\nconst x = 1;';
  assert.equal(inspectConflictMarkers(broken).unclosedMarker, true);
  assert.equal(inspectConflictMarkers('=======\nyatim').unclosedMarker, true);
});

test('normalizeCrossPlatformPath mengubah separator Windows menjadi POSIX bersih dan menolak NUL', () => {
  assert.equal(normalizeCrossPlatformPath('src\\components\\Button.tsx'), 'src/components/Button.tsx');
  assert.equal(normalizeCrossPlatformPath('pages/../app/page.tsx'), 'app/page.tsx');
  assert.throws(() => normalizeCrossPlatformPath('bad\0path'), TypeError);
});

test('simulasi Git sandbox nyata di direktori sementara menghasilkan conflict marker dan dibersihkan', (t) => {
  const sandboxParent = fs.mkdtempSync(path.join(os.tmpdir(), 'f05-test-'));
  t.after(() => fs.rmSync(sandboxParent, { recursive: true, force: true }));

  const sim = runGitSandboxSimulation(sandboxParent);
  assert.equal(sim.mergeConflicted, true);
  assert.match(sim.conflictedContent, /<<<<<<< HEAD/);
  assert.match(sim.conflictedContent, />>>>>>> feat\/konfig-env/);
  assert.ok(sim.logLines.length >= 3);
  assert.equal(fs.readdirSync(sandboxParent).length, 0);
});

test('parseConventionalCommit mendukung BREAKING-CHANGE dengan tanda hubung dan menolak deskripsi bertitik', () => {
  const hyphen = parseConventionalCommit('feat(ui): tombol baru\n\nBREAKING-CHANGE: ganti prop size');
  assert.equal(hyphen.valid, true);
  assert.equal(hyphen.bump, 'major');

  const trailingDot = parseConventionalCommit('fix: betulkan tata letak.');
  assert.equal(trailingDot.valid, false);
});

test('auditGitIgnore menerima !.env.example saat memakai .env* dan melaporkan pola yang kurang', () => {
  const safeWildcard = 'node_modules/\n.env*\n!.env.example\ndist/\n.next/\n';
  assert.equal(auditGitIgnore(safeWildcard).ok, true);

  const incomplete = 'node_modules/\ndist/\n';
  const res = auditGitIgnore(incomplete);
  assert.equal(res.ok, false);
  assert.ok(res.missing.includes('.env'));
  assert.ok(res.missing.includes('.next (Next.js)'));
});

test('normalizeCrossPlatformPath merapikan slash ganda dan segmen relatif ./ dan ../', () => {
  assert.equal(normalizeCrossPlatformPath('src//app///page.tsx'), 'src/app/page.tsx');
  assert.equal(normalizeCrossPlatformPath('./src\\..\\lib\\index.mjs'), 'lib/index.mjs');
});
