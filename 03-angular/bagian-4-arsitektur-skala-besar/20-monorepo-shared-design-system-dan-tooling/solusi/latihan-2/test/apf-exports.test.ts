// File: test/apf-exports.test.ts
import { describe, expect, it } from 'vitest';
import { validateApfExports } from '../src/apf-exports.js';

describe('Latihan 2 · APF Exports Validator', () => {
  it('mewajibkan .d.ts dan .mjs pada entrypoint "." hasil ng-packagr', () => {
    expect(
      validateApfExports({
        '.': {
          types: './index.d.ts',
          default: './fesm2022/fincore-ui.mjs',
        },
      })
    ).toBe(true);
    expect(validateApfExports({ '.': { default: './index.js' } })).toBe(false);
  });
});
