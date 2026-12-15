// File: test/turbo-validator.test.ts
import { describe, expect, it } from 'vitest';
import { validateTurboPipeline } from '../src/turbo-validator.ts';

describe('Latihan 1 · validateTurboPipeline', () => {
  it('menerima pipeline dengan ^build dan outputs dist/** serta menolak konfigurasi pincang', () => {
    expect(
      validateTurboPipeline({
        build: { dependsOn: ['^build'], outputs: ['dist/**'] },
      }),
    ).toBe(true);
    expect(validateTurboPipeline({ build: { dependsOn: [] } })).toBe(false);
  });
});
