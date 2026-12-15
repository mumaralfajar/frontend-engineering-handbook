// File: test/client-slot.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ClientPanel } from '../src/client-slot.tsx';

afterEach(() => cleanup());

describe('Latihan 2 — Pola Komposisi Children Slot', () => {
  it('me-render Server JSX yang disisipkan melalui prop children', () => {
    render(
      <ClientPanel heading="Promo">
        <p data-testid="server-node">Konten Server</p>
      </ClientPanel>,
    );
    expect(screen.getByTestId('server-node').textContent).toBe('Konten Server');
  });
});
