// File: test/split-shared-module.test.ts
import { describe, expect, it } from 'vitest';
import { classifySharedSymbol } from '../src/split-shared-module.js';

describe('Latihan 4 · SharedModule Splitter', () => {
  it('memetakan komponen ke shared/ui, service ke data-access, dan helper ke shared/util', () => {
    expect(classifySharedSymbol('component')).toBe('shared/ui');
    expect(classifySharedSymbol('service')).toBe('domain/data-access');
    expect(classifySharedSymbol('pure-fn')).toBe('shared/util');
  });
});
