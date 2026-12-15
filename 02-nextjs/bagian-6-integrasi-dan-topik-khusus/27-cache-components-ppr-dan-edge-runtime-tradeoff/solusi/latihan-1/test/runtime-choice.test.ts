// File: test/runtime-choice.test.ts
import { describe, expect, it } from 'vitest';
import { chooseNextRuntime } from '../src/runtime-choice';

describe('Latihan 1 — Selektor Runtime Node.js vs Edge', () => {
  it('memilih nodejs untuk koneksi DB TCP dan edge untuk gateway stateless', () => {
    expect(
      chooseNextRuntime({ needsTcpDb: true, needsNodeFs: false, statelessOnly: true })
    ).toBe('nodejs');
    expect(
      chooseNextRuntime({ needsTcpDb: false, needsNodeFs: false, statelessOnly: true })
    ).toBe('edge');
  });
});
