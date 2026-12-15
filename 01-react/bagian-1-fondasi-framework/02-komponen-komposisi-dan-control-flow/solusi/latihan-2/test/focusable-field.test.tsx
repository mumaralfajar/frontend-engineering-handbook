// File: test/focusable-field.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, expect, test } from 'vitest';
import { FocusableField } from '../src/focusable-field.tsx';

afterEach(() => {
  cleanup();
});

test('FocusableField menerima ref sebagai prop langsung React 19 dan menautkan pesan error aksesibel', () => {
  const inputRef = createRef<HTMLInputElement>();

  render(
    <FocusableField
      ref={inputRef}
      id="customer-phone"
      label="Nomor WhatsApp"
      value=""
      errorMessage="Nomor wajib dimulai +62 atau 08."
      onChange={() => {}}
    />,
  );

  inputRef.current?.focus();
  const input = screen.getByLabelText('Nomor WhatsApp');
  expect(document.activeElement).toBe(input);
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(input.getAttribute('aria-describedby')).toBe('customer-phone-error');
  expect(screen.getByRole('alert').textContent).toContain('Nomor wajib dimulai');
});
