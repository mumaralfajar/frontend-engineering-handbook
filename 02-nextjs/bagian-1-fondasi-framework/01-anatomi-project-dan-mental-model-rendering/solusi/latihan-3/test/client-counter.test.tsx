// File: test/client-counter.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { WishlistCounter } from '../src/client-counter.tsx';

afterEach(() => cleanup());

describe('Latihan 3 — Isolasi Pulau Client Component', () => {
  it('menambah counter wishlist saat tombol diklik', async () => {
    const user = userEvent.setup();
    render(<WishlistCounter initial={3} />);
    const btn = screen.getByRole('button', { name: /wishlist/i });
    await user.click(btn);
    expect(btn.textContent).toBe('Wishlist (4)');
  });
});
