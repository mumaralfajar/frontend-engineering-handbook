// File: test/lazy-detail-router.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, expect, test } from 'vitest';
import { lazyDetailRoutes } from '../src/lazy-detail-router.tsx';

afterEach(() => {
  cleanup();
});

test('lazy route memuat komponen asinkron dan ErrorBoundary menangani Response 404', async () => {
  const okRouter = createMemoryRouter(lazyDetailRoutes, { initialEntries: ['/services/SVC-1'] });
  render(<RouterProvider router={okRouter} />);
  await waitFor(() => {
    expect(screen.getByTestId('lazy-title').textContent).toBe('Layanan SVC-1');
  });

  cleanup();
  const missingRouter = createMemoryRouter(lazyDetailRoutes, { initialEntries: ['/services/NOPE'] });
  render(<RouterProvider router={missingRouter} />);
  await waitFor(() => {
    expect(screen.getByTestId('err-box').textContent).toBe('HTTP 404');
  });
});
