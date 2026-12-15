// File: test/use-promise-badge.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { StockPromiseBadge } from '../src/use-promise-badge.tsx';

afterEach(() => cleanup());

describe('Latihan 3 — Membuka Promise Server via React 19 use()', () => {
  it('menangguhkan render lewat Suspense lalu menampilkan hasil Promise', async () => {
    await act(async () => {
      render(
        <Suspense fallback={<p>Memuat stok...</p>}>
          <StockPromiseBadge stockPromise={Promise.resolve(14)} />
        </Suspense>,
      );
    });
    expect(screen.getByTestId('stock-count').textContent).toBe('Stok: 14');
  });
});
