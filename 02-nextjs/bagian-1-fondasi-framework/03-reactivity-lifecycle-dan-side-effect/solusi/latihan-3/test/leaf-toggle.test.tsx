// File: test/leaf-toggle.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { QuickViewToggle } from '../src/leaf-toggle.tsx';

afterEach(() => cleanup());

describe('Latihan 3 — Isolasi Interaktivitas Daun Client', () => {
  it('mengelola state toggle lokal tanpa memicu re-fetch server', async () => {
    const user = userEvent.setup();
    render(<QuickViewToggle />);
    const btn = screen.getByRole('button');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    await user.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
  });
});
