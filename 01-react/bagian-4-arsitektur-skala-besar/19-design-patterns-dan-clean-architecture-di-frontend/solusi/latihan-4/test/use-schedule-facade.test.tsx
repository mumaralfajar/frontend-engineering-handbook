// File: test/use-schedule-facade.test.tsx
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useScheduleFacade } from '../src/use-schedule-facade.ts';

describe('Latihan 4 · useScheduleFacade', () => {
  it('mengelola strategi diskon serta pemindahan slot dengan undo', () => {
    const { result } = renderHook(() =>
      useScheduleFacade([{ id: 'AR-1', time: '09:00', priceRupiah: 100000 }]),
    );

    act(() => result.current.setDiscountPercent(10));
    expect(result.current.viewSlots[0]?.finalRupiah).toBe(90000);

    act(() => result.current.moveSlot('AR-1', '13:00'));
    expect(result.current.viewSlots[0]?.time).toBe('13:00');

    act(() => result.current.undoLastMove());
    expect(result.current.viewSlots[0]?.time).toBe('09:00');
  });
});
