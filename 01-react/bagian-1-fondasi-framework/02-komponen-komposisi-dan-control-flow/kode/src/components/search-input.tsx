// File: src/components/search-input.tsx
import type { Ref } from 'react';

export interface SearchInputProps {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly placeholder?: string | undefined;
  readonly onChange: (nextValue: string) => void;
  readonly ref?: Ref<HTMLInputElement> | undefined;
}

export function SearchInput({
  id,
  label,
  value,
  placeholder = 'Cari nama pelanggan atau layanan...',
  onChange,
  ref,
}: SearchInputProps) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        ref={ref}
        id={id}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </div>
  );
}
