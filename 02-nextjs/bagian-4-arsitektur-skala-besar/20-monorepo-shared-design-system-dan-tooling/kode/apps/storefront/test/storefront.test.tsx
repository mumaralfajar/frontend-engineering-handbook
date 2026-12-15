// File: apps/storefront/test/storefront.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import HomePage from '../src/app/page';

afterEach(() => cleanup());

describe('@nusamarket/storefront', () => {
  it('mengonsumsi @nusamarket/contracts dan @nusamarket/ui di halaman Next.js', () => {
    render(<HomePage />);
    expect(screen.getByTestId('shared-price-tag').textContent).toContain('85.000');
  });
});
