// File: test/ngsw-validator.test.ts
import { describe, expect, it } from 'vitest';
import { validateNgswConfig } from '../src/ngsw-validator.js';

describe('Latihan 1 · NGSW Config Validator', () => {
  it('menerima index /index.html dengan assetGroups non-kosong', () => {
    expect(
      validateNgswConfig({
        index: '/index.html',
        assetGroups: [{ name: 'app' }],
      })
    ).toBe(true);
    expect(validateNgswConfig({ index: '/app.html', assetGroups: [] })).toBe(
      false
    );
  });
});
