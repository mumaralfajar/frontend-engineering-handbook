// File: test/safe-rich-note.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SafeRichNote } from '../src/safe-rich-note.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 2 · SafeRichNote', () => {
  it('menghapus script & onerror XSS sambil mempertahankan tag aman', () => {
    render(
      <SafeRichNote html="<p>Catatan <strong>penting</strong></p><img src=x onerror=alert(1)><script>evil()</script>" />,
    );
    const el = screen.getByTestId('safe-note');
    expect(el.innerHTML).toContain('<strong>penting</strong>');
    expect(el.innerHTML).not.toContain('<script');
    expect(el.innerHTML).not.toContain('onerror');
  });
});
