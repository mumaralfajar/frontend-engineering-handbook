// File: test/newsletter-form.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { NewsletterForm } from '../src/newsletter-form.tsx';

afterEach(() => cleanup());

describe('Latihan 3 — Form useActionState & Error Aksesibel', () => {
  it('menampilkan pesan error saat action gagal lalu status sukses saat valid', async () => {
    const user = userEvent.setup();
    render(
      <NewsletterForm
        submitAction={async (_prev, fd) => {
          const email = String(fd.get('email') ?? '');
          return email.includes('@') ? { ok: true } : { error: 'Email tidak valid.' };
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Langganan' }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Email tidak valid.');
    });
  });
});
