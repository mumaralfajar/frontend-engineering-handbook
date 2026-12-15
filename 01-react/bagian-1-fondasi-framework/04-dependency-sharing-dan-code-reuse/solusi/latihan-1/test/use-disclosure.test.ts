// File: test/use-disclosure.test.ts
import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';
import { useDisclosure } from '../src/use-disclosure.ts';

test('useDisclosure mengelola status buka/tutup dan atribut ARIA dengan konsisten', () => {
  const { result } = renderHook(() => useDisclosure(false));
  expect(result.current.isOpen).toBe(false);
  expect(result.current.getTriggerProps()['aria-expanded']).toBe(false);
  expect(result.current.getPanelProps().hidden).toBe(true);

  act(() => {
    result.current.toggle();
  });
  expect(result.current.isOpen).toBe(true);
  expect(result.current.getTriggerProps()['aria-expanded']).toBe(true);
  expect(result.current.getPanelProps().hidden).toBe(false);

  act(() => {
    result.current.close();
  });
  expect(result.current.isOpen).toBe(false);
});
