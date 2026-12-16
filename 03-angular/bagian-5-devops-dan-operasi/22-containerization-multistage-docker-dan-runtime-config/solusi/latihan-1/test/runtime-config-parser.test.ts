// File: test/runtime-config-parser.test.ts
import { describe, expect, it } from 'vitest';
import { parseRuntimeConfig } from '../src/runtime-config-parser.js';

describe('Latihan 1 · Runtime Config Parser', () => {
  it('menerima HTTPS valid dan menolak HTTP plaintext', () => {
    expect(
      parseRuntimeConfig({
        apiBaseUrl: 'https://api.fincore.id',
        env: 'production',
      })
    ).toEqual({ apiBaseUrl: 'https://api.fincore.id', env: 'production' });
    expect(() =>
      parseRuntimeConfig({
        apiBaseUrl: 'http://api.fincore.id',
        env: 'production',
      })
    ).toThrow(/HTTPS/);
  });
});
