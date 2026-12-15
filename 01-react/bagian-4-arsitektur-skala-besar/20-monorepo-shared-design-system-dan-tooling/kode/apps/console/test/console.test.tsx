// File: apps/console/test/console.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';

afterEach(() => cleanup());

describe('@antrerapi/console · Integrasi Workspace Monorepo', () => {
  it('merakit kontrak Zod @antrerapi/contracts dan komponen @antrerapi/ui', () => {
    render(<App />);
    expect(screen.getByText(/Ayu Lestari/)).toBeTruthy();
    expect(screen.getByText('MENUNGGU')).toBeTruthy();
  });
});
