// File: test/async-price-tag.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AsyncPriceTag } from '../src/async-price-tag';

afterEach(() => cleanup());

describe('Latihan 3 — Async Server Component Terisolasi', () => {
  it('me-render hasil JSX setelah await fungsi async component', async () => {
    const jsx = await AsyncPriceTag({ priceIdr: 85000 });
    render(jsx);
    expect(screen.getByTestId('async-price').textContent).toContain('85.000');
  });
});
