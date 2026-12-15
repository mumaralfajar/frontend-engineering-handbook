// File: test/undo-redo-stack.test.ts
import { describe, expect, it } from 'vitest';
import { createUndoRedoStack } from '../src/undo-redo-stack.ts';

describe('Latihan 3 · createUndoRedoStack', () => {
  it('mendukung execute, undo, redo, dan batas maxHistory', () => {
    const stack = createUndoRedoStack(0, 2);
    stack.execute({ execute: (n) => n + 10, undo: (n) => n - 10 });
    stack.execute({ execute: (n) => n + 5, undo: (n) => n - 5 });
    expect(stack.getState()).toBe(15);

    stack.undo();
    expect(stack.getState()).toBe(10);
    stack.redo();
    expect(stack.getState()).toBe(15);
  });
});
