// File: test/subtree-provider.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CurrencyBadge, CurrencyProvider } from '../src/subtree-provider.tsx';

afterEach(() => cleanup());

describe('Latihan 3 — Context Provider pada Subtree Client', () => {
  it('menyediakan nilai context ke daun client sambil me-render children slot', () => {
    render(
      <CurrencyProvider currency="IDR">
        <p data-testid="server-text">Konten SSR</p>
        <CurrencyBadge />
      </CurrencyProvider>,
    );
    expect(screen.getByTestId('server-text').textContent).toBe('Konten SSR');
    expect(screen.getByTestId('currency-badge').textContent).toBe('IDR');
  });
});
