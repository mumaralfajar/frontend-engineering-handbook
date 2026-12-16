// File: test/lib-generator.test.ts
import { describe, expect, it } from 'vitest';
import { generateLibProjectJson } from '../src/lib-generator.js';

describe('Latihan 4 · Internal Library Generator', () => {
  it('menyematkan tags scope dan type sesuai standar boundary FinCore', () => {
    expect(generateLibProjectJson('transfer', 'ui', 'amount-badge')).toEqual({
      name: 'transfer-amount-badge',
      projectType: 'library',
      sourceRoot: 'libs/transfer/amount-badge/src',
      tags: ['scope:transfer', 'type:ui'],
    });
  });
});
