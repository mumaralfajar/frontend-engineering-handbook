// File: test/composition.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import HomePage from '../src/app/page';
import { isSerializableRscProp } from '../src/lib/serialization-guard';

afterEach(() => {
  cleanup();
});

describe('Modul 02 Next.js — Komposisi Server JSX & Serialisasi Props', () => {
  it('memvalidasi serialisasi props lintas batas Server ke Client', () => {
    expect(isSerializableRscProp({ id: 'P-1', tags: ['kopi'], createdAt: new Date() })).toBe(true);
    expect(isSerializableRscProp({ onSave: () => {} })).toBe(false);
    expect(isSerializableRscProp(new Map())).toBe(false);
  });

  it('meneruskan Server JSX ke Client FilterDrawer via children dan mendukung toggle', async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    expect(screen.getByTestId('server-product-list').textContent).toContain('Kopi Toraja Kalosi');

    await user.click(screen.getByTestId('toggle-drawer'));
    expect(screen.queryByTestId('drawer-content')).toBeNull();

    await user.click(screen.getByTestId('toggle-drawer'));
    expect(screen.getByTestId('server-product-list').textContent).toContain('Batik Tulis Lasem');
  });
});
