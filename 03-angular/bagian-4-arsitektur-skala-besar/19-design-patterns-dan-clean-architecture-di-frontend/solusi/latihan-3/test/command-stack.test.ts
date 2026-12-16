// File: test/command-stack.test.ts
import { describe, expect, it } from 'vitest';
import { createTransferCommandStack } from '../src/command-stack.js';

describe('Latihan 3 · Command Stack Undo', () => {
  it('mengembalikan state sebelum addDraft saat undo dipanggil', () => {
    const stack = createTransferCommandStack(['TX-1']);
    stack.addDraft('TX-2');
    expect(stack.getItems()).toEqual(['TX-1', 'TX-2']);
    expect(stack.undo()).toBe(true);
    expect(stack.getItems()).toEqual(['TX-1']);
  });
});
