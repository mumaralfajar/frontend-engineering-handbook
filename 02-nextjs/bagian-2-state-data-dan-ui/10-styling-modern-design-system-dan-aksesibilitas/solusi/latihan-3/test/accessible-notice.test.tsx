// File: test/accessible-notice.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { AccessibleNotice } from '../src/accessible-notice';

afterEach(() => cleanup());

describe('Latihan 3 — Dialog Aksesibel WCAG 2.2 AA', () => {
  it('menutup dialog dengan tombol Escape', async () => {
    const user = userEvent.setup();
    render(<AccessibleNotice />);

    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
