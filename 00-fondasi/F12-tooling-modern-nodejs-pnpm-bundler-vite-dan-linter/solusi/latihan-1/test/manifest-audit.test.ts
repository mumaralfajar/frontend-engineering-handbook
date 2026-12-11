// File: test/manifest-audit.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { auditPackageManifest, extractPackageName } from '../src/manifest-audit.ts';

test('auditPackageManifest mendeteksi phantom dependency dan build tool di dependencies produksi', () => {
  const dirty = auditPackageManifest(
    {
      name: 'contoh-buruk',
      dependencies: { vite: '8.4.2' },
    },
    ['node:fs', './lokal.ts', 'lodash/debounce', '@scope/ui/button'],
  );

  assert.equal(dirty.ok, false);
  assert.deepEqual(dirty.phantomDependencies, ['lodash', '@scope/ui']);
  assert.deepEqual(dirty.misplacedDevTools, ['vite']);
  assert.equal(dirty.warnings.length, 1);

  const clean = auditPackageManifest(
    {
      name: 'contoh-bersih',
      type: 'module',
      dependencies: { '@scope/ui': '1.0.0' },
      devDependencies: { vite: '8.4.2' },
    },
    ['node:path', './komponen.ts', '@scope/ui/button'],
  );
  assert.equal(clean.ok, true);
  assert.equal(extractPackageName('./lokal.ts'), null);
  assert.equal(extractPackageName('#internal/helper'), null);
  assert.equal(extractPackageName('   '), null);
});
