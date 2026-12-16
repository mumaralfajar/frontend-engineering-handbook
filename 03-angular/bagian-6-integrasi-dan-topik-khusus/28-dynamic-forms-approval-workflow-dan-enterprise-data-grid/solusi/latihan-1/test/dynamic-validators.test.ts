// File: test/dynamic-validators.test.ts
import { describe, expect, it } from 'vitest';
import { buildDynamicFieldValidators } from '../src/dynamic-validators';

describe('M28 Latihan 1 · Validator Dinamis JSON', () => {
  it('memvalidasi field required dan batas min secara akurat', () => {
    expect(buildDynamicFieldValidators({ key: 'tenor', required: true }, '')).toHaveLength(1);
    expect(buildDynamicFieldValidators({ key: 'tenor', min: 6 }, 3)).toHaveLength(1);
    expect(buildDynamicFieldValidators({ key: 'tenor', required: true, min: 6 }, 12)).toEqual([]);
  });
});
