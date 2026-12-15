// File: test/remote-fallback-shell.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RemoteFallbackShell } from '../src/remote-fallback-shell.tsx';

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('Latihan 3 · RemoteFallbackShell', () => {
  it('menampilkan fallback lalu pulih saat loader berhasil pada retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    let fail = true;

    await act(async () => {
      render(
        <RemoteFallbackShell
          loader={async () => {
            if (fail) throw new Error('Network down');
            return { default: () => <p>Remote OK</p> };
          }}
          onReset={() => {
            fail = false;
          }}
        />,
      );
    });

    expect((await screen.findByRole('alert')).textContent).toContain('Remote gagal dimuat');
    await user.click(screen.getByRole('button', { name: 'Muat ulang remote' }));
    expect(await screen.findByText('Remote OK')).toBeTruthy();
  });
});
