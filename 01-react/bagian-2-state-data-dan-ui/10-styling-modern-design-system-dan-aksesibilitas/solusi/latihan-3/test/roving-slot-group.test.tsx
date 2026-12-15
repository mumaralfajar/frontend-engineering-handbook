// File: test/roving-slot-group.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { RovingSlotGroup } from '../src/roving-slot-group.tsx';

afterEach(() => {
  cleanup();
});

describe('Latihan 3 · RovingSlotGroup', () => {
  it('memindahkan tabIndex=0 dan fokus saat ArrowRight dan ArrowLeft ditekan', async () => {
    const user = userEvent.setup();
    render(<RovingSlotGroup />);

    const r0 = screen.getByRole('radio', { name: '09:00' });
    const r1 = screen.getByRole('radio', { name: '10:00' });
    const r2 = screen.getByRole('radio', { name: '11:00' });

    r0.focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(r1);
    expect(r1.tabIndex).toBe(0);

    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(document.activeElement).toBe(r2);

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(r0);

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(r2);
  });
});
