// File: test/publish-gate.test.ts
import { describe, expect, it } from 'vitest';
import { hasValidEsmExports } from '../src/publish-gate.ts';

describe('Latihan 4 — Gate Konfigurasi Publishing ESM', () => {
  it('meloloskan package.json dengan type module, sideEffects false, dan exports types+import', () => {
    expect(
      hasValidEsmExports({
        type: 'module',
        sideEffects: false,
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
    ).toBe(true);
    expect(hasValidEsmExports({ type: 'commonjs' })).toBe(false);
  });
});
