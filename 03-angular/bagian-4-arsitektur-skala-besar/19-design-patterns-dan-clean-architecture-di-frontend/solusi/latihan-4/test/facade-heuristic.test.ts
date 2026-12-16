// File: test/facade-heuristic.test.ts
import { describe, expect, it } from 'vitest';
import { shouldIntroduceFacade } from '../src/facade-heuristic.js';

describe('Latihan 4 · Facade Necessity Heuristic', () => {
  it('menyarankan akses Store langsung untuk 1 service lokal dan Facade untuk koordinasi >= 2', () => {
    expect(shouldIntroduceFacade(1, false)).toBe(false);
    expect(shouldIntroduceFacade(2, false)).toBe(true);
    expect(shouldIntroduceFacade(1, true)).toBe(true);
  });
});
