// File: src/headless/use-controllable-state.ts
import { useCallback, useState } from 'react';

export function useControllableState<T>(params: {
  value?: T | undefined;
  defaultValue: T;
  onChange?: ((next: T) => void) | undefined;
}): readonly [T, (next: T) => void] {
  const [uncontrolled, setUncontrolled] = useState<T>(params.defaultValue);
  const isControlled = params.value !== undefined;
  const current = isControlled ? (params.value as T) : uncontrolled;

  const setValue = useCallback(
    (next: T) => {
      if (!isControlled) {
        setUncontrolled(next);
      }
      params.onChange?.(next);
    },
    [isControlled, params.onChange],
  );

  return [current, setValue] as const;
}
