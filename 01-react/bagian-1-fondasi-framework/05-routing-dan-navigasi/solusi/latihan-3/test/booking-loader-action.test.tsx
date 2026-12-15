// File: test/booking-loader-action.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, expect, test } from 'vitest';
import { createQueueRoutes } from '../src/booking-loader-action.tsx';

afterEach(() => {
  cleanup();
});

test('Form method="post" memicu action dan otomatis me-revalidate loader React Router v8', async () => {
  const user = userEvent.setup();
  const router = createMemoryRouter(createQueueRoutes(), { initialEntries: ['/queue'] });

  render(<RouterProvider router={router} />);
  await waitFor(() => {
    expect(screen.getByTestId('queue-status').textContent).toBe('Status: waiting');
  });

  await user.click(screen.getByRole('button', { name: 'Tandai Hadir' }));
  await waitFor(() => {
    expect(screen.getByTestId('queue-status').textContent).toBe('Status: checked-in');
  });
});
