// File: test/controllable.test.ts
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useToggleState } from '../src/controllable.ts';

describe('Latihan 1 — useToggleState Controlled vs Uncontrolled', () => {
  it('mengelola state internal pada mode uncontrolled dan memanggil onOpenChange', () => {
    const onOpenChange = vi.fn();
    const { result } = renderHook(() =>
      useToggleState({ defaultOpen: false, onOpenChange }),
    );
    expect(result.current[0]).toBe(false);
    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });
});
