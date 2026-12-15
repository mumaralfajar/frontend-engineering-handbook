// File: src/ref-prop-component.tsx
import type { Ref } from 'react';

export function ModernField({
  label,
  ref,
}: {
  label: string;
  ref?: Ref<HTMLInputElement>;
}) {
  return (
    <label>
      {label}
      <input ref={ref} />
    </label>
  );
}
