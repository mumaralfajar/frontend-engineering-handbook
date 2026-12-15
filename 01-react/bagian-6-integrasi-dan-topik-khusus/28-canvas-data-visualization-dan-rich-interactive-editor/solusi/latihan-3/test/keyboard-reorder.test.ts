// File: test/keyboard-reorder.test.ts
import { describe, expect, it } from 'vitest';
import { moveItemByDirection } from '../src/keyboard-reorder.ts';

describe('Latihan 3 — Reorder Slot Aksesibel via Keyboard', () => {
  it('menukar item ke atas/bawah dan mengabaikan batas ujung array', () => {
    expect(moveItemByDirection(['A', 'B', 'C'], 1, 'up')).toEqual(['B', 'A', 'C']);
    expect(moveItemByDirection(['A', 'B', 'C'], 0, 'up')).toEqual(['A', 'B', 'C']);
  });
});
