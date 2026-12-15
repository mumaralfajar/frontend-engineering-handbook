// File: test/drawer-panel.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { DrawerPanel } from '../src/drawer-panel.tsx';
import { useDrawerUiStore } from '../src/drawer-ui-store.ts';

afterEach(() => {
  cleanup();
  useDrawerUiStore.setState({ drawerOpen: false, unreadBadgeCount: 0 });
});

describe('Latihan 3 · DrawerPanel + useShallow', () => {
  it('tidak re-render saat unreadBadgeCount berubah', async () => {
    const user = userEvent.setup();
    let renders = 0;

    render(<DrawerPanel onRender={() => { renders += 1; }} />);
    expect(renders).toBe(1);

    act(() => {
      useDrawerUiStore.getState().setUnreadCount(5);
    });
    expect(renders).toBe(1);

    await user.click(screen.getByRole('button', { name: 'Buka' }));
    expect(renders).toBe(2);
  });
});
