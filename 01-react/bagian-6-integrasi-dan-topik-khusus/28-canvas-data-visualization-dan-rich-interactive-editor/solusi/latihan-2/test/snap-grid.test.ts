// File: test/snap-grid.test.ts
import { describe, expect, it } from 'vitest';
import { snapSlotOffsetMinutes } from '../src/snap-grid.ts';

describe('Latihan 2 — Engine Snap-to-Grid 15 Menit', () => {
  it('membulatkan pergeseran piksel ke kelipatan 15 menit terdekat', () => {
    expect(snapSlotOffsetMinutes(28)).toBe(15);
    expect(snapSlotOffsetMinutes(42)).toBe(30);
    expect(snapSlotOffsetMinutes(-19)).toBe(-15);
  });
});
