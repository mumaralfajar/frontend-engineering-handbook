// File: test/nested-console-routes.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, expect, test } from 'vitest';
import { nestedConsoleRoutes } from '../src/nested-console-routes.tsx';

afterEach(() => {
  cleanup();
});

test('nestedConsoleRoutes mempertahankan layout dan memperbarui aria-current pada NavLink', async () => {
  const user = userEvent.setup();
  const router = createMemoryRouter(nestedConsoleRoutes, { initialEntries: ['/'] });

  render(<RouterProvider router={router} />);
  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Ringkasan Harian' })).toBeTruthy();
  });
  expect(screen.getByRole('link', { name: 'Ringkasan' }).getAttribute('aria-current')).toBe('page');

  await user.click(screen.getByRole('link', { name: 'Layanan' }));
  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Daftar Layanan' })).toBeTruthy();
  });
  expect(screen.getByRole('link', { name: 'Layanan' }).getAttribute('aria-current')).toBe('page');
  expect(screen.getByRole('link', { name: 'Ringkasan' }).getAttribute('aria-current')).toBeNull();
});
