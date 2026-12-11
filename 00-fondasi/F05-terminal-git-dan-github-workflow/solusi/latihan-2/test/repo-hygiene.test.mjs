// File: test/repo-hygiene.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { auditRepoConfigs, generateRecommendedConfigs } from '../src/repo-hygiene.mjs';

test('konfigurasi bawaan generateRecommendedConfigs lolos auditRepoConfigs', () => {
  const recommended = generateRecommendedConfigs();
  assert.deepEqual(auditRepoConfigs(recommended), { ok: true, issues: [] });
});

test('auditRepoConfigs mendeteksi hilangnya aturan CRLF .ps1 dan .env* tanpa negasi', () => {
  const res = auditRepoConfigs({
    gitignore: 'node_modules/\n.env*\ndist/\n.next/\n',
    gitattributes: '* text=auto eol=lf\n',
  });
  assert.equal(res.ok, false);
  assert.equal(res.issues.length, 2);
});
