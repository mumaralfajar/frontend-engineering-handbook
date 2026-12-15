// File: test/semver-bump.test.ts
import { describe, expect, it } from 'vitest';
import { evaluateSemverBump } from '../src/semver-bump.ts';

describe('Latihan 4 · evaluateSemverBump', () => {
  it('memilih bump tertinggi (major > minor > patch)', () => {
    expect(evaluateSemverBump(['patch', 'minor', 'major'])).toBe('major');
    expect(evaluateSemverBump(['patch', 'minor'])).toBe('minor');
    expect(evaluateSemverBump(['patch'])).toBe('patch');
  });
});
