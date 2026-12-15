// File: src/newsletter-form.tsx
'use client';

import { useActionState } from 'react';

export interface SubscribeState {
  readonly error?: string;
  readonly ok?: boolean;
}

export function NewsletterForm({
  submitAction,
}: {
  submitAction: (prev: SubscribeState, fd: FormData) => Promise<SubscribeState>;
}) {
  const [state, formAction, isPending] = useActionState(submitAction, {});

  return (
    <form action={formAction}>
      <label htmlFor="email">Email:</label>
      <input id="email" name="email" type="email" />
      <button type="submit" disabled={isPending}>
        {isPending ? 'Mengirim...' : 'Langganan'}
      </button>
      {state.error ? <p role="alert">{state.error}</p> : null}
      {state.ok ? <p role="status">Berhasil terdaftar.</p> : null}
    </form>
  );
}
