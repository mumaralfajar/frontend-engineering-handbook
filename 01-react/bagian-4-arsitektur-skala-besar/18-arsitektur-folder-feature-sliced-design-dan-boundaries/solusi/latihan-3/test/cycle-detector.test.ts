// File: test/cycle-detector.test.ts
import { describe, expect, it } from 'vitest';
import { detectImportCycles } from '../src/cycle-detector.ts';

describe('Latihan 3 · detectImportCycles', () => {
  it('mengembalikan jalur siklus saat terjadi circular dependency', () => {
    expect(
      detectImportCycles({
        'features/a': ['features/b'],
        'features/b': ['features/a'],
      }),
    ).toEqual(['features/a', 'features/b', 'features/a']);
  });
});
