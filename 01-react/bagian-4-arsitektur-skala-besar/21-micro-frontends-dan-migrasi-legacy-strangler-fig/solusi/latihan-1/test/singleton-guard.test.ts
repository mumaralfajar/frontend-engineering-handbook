// File: test/singleton-guard.test.ts
import { describe, expect, it } from 'vitest';
import { checkSharedSingletonVersion } from '../src/singleton-guard.ts';

describe('Latihan 1 · checkSharedSingletonVersion', () => {
  it('menerima major version sama dan menolak versi major berbeda', () => {
    expect(checkSharedSingletonVersion('19.3.1', '19.2.0')).toBe(true);
    expect(checkSharedSingletonVersion('19.3.1', '18.3.0')).toBe(false);
  });
});
