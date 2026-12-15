// File: src/controllable.ts
import { useState } from 'react';

export function useToggleState(params: {
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
}): readonly [boolean, (next: boolean) => void] {
  const [internal, setInternal] = useState<boolean>(params.defaultOpen ?? false);
  const controlled = params.open !== undefined;
  const current = controlled ? Boolean(params.open) : internal;

  function setOpen(next: boolean) {
    if (!controlled) setInternal(next);
    params.onOpenChange?.(next);
  }

  return [current, setOpen] as const;
}
