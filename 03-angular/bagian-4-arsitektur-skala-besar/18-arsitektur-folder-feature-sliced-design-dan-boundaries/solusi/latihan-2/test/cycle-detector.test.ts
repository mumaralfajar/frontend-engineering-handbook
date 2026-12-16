// File: test/cycle-detector.test.ts
import { describe, expect, it } from 'vitest';
import { detectCircularDependencies } from '../src/cycle-detector.js';

describe('Latihan 2 · Circular Dependency Detector', () => {
  it('mendeteksi siklus A -> B -> A dan meloloskan DAG searah', () => {
    expect(
      detectCircularDependencies({
        feature: ['data-access', 'ui'],
        'data-access': ['util'],
        ui: ['util'],
        util: [],
      })
    ).toBe(false);

    expect(
      detectCircularDependencies({
        a: ['b'],
        b: ['a'],
      })
    ).toBe(true);
  });
});
