// File: test/reactive-classifier.test.ts
import { describe, expect, it } from 'vitest';
import { classifyReactivePrimitive } from '../src/reactive-classifier';

describe('M27 Latihan 4 · Klasifikasi Signal vs RxJS', () => {
  it('memilih signal untuk derived state sinkron dan rxjs untuk pembatalan/time window', () => {
    expect(
      classifyReactivePrimitive({
        synchronousDerivedState: true,
        needsCancellationOrTimeWindow: false,
      })
    ).toBe('signal');
    expect(
      classifyReactivePrimitive({
        synchronousDerivedState: false,
        needsCancellationOrTimeWindow: true,
      })
    ).toBe('rxjs');
  });
});
