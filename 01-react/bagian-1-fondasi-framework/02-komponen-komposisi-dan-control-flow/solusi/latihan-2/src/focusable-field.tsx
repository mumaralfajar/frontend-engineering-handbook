// File: src/focusable-field.tsx
import type { Ref } from 'react';

export interface FocusableFieldProps {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly errorMessage?: string;
  readonly onChange: (value: string) => void;
  readonly ref?: Ref<HTMLInputElement>;
}

export function FocusableField({
  id,
  label,
  value,
  errorMessage,
  onChange,
  ref,
}: FocusableFieldProps) {
  const errorId = `${id}-error`;
  const hasError = typeof errorMessage === 'string' && errorMessage.trim().length > 0;

  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        ref={ref}
        id={id}
        type="text"
        value={value}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      {hasError ? (
        <p id={errorId} role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
