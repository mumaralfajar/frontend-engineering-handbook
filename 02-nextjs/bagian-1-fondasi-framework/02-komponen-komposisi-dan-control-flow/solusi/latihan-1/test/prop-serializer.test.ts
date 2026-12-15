// File: test/prop-serializer.test.ts
import { describe, expect, it } from 'vitest';
import { assertSerializableProps } from '../src/prop-serializer.ts';

describe('Latihan 1 — Guard Serialisasi Props Server -> Client', () => {
  it('lolos untuk data JSON dan melempar TypeError untuk callback fungsi', () => {
    expect(() => assertSerializableProps({ id: 'NM-1', qty: 2 })).not.toThrow();
    expect(() => assertSerializableProps({ onClick: () => {} })).toThrow(/diserialisasi/i);
  });
});
