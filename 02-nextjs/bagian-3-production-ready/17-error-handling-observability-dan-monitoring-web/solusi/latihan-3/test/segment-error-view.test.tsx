// File: test/segment-error-view.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SegmentErrorView } from '../src/segment-error-view';

afterEach(() => cleanup());

describe('Latihan 3 — Segment Error Boundary', () => {
  it('menampilkan digest dan menjalankan reset saat tombol diklik', async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    render(<SegmentErrorView digest="DIG-404" onReset={onReset} />);

    expect(screen.getByRole('alert').textContent).toContain('DIG-404');
    await user.click(screen.getByRole('button', { name: /muat ulang segmen/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
