// File: test/safe-multicast.test.ts
import { describe, expect, it } from 'vitest';
import { createSafeMulticast } from '../src/safe-multicast';

describe('M27 Latihan 2 · Multicast RefCount Aman', () => {
  it('menghubungkan upstream sekali dan melepas saat seluruh subscriber berhenti', () => {
    let connects = 0;
    let disconnects = 0;
    const bus = createSafeMulticast<number>(
      () => connects++,
      () => disconnects++
    );

    const a: number[] = [];
    const b: number[] = [];
    const unsubA = bus.subscribe((v) => a.push(v));
    bus.emit(16000);
    const unsubB = bus.subscribe((v) => b.push(v));

    expect(connects).toBe(1);
    expect(b).toEqual([16000]);
    unsubA();
    expect(disconnects).toBe(0);
    unsubB();
    expect(disconnects).toBe(1);
    expect(bus.isUpstreamConnected()).toBe(false);
  });
});
