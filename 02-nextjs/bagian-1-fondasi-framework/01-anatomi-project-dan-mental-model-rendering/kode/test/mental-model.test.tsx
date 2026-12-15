// File: test/mental-model.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it } from 'vitest';
import HomePage from '../src/app/page';
import { proxy } from '../src/proxy';

afterEach(() => {
  cleanup();
});

describe('Modul 01 Next.js — Anatomi Project & Mental Model Server-First', () => {
  it('menyuntikkan header region pada Next.js 16 proxy.ts', () => {
    const req = new NextRequest('https://nusamarket.test/products', {
      headers: { 'x-region-override': 'ID-DPS' },
    });
    const res = proxy(req);
    expect(res.headers.get('x-nusamarket-region')).toBe('ID-DPS');
  });

  it('me-render Server Component halaman awal beserta Client leaf interaktif', async () => {
    const user = userEvent.setup();
    const jsx = await HomePage();
    render(jsx);

    expect(screen.getByTestId('catalog-list').textContent).toContain('Kopi Arabika Gayo 250g');
    const btn = screen.getByTestId('like-button');
    expect(btn.textContent).toContain('12');

    await user.click(btn);
    expect(btn.textContent).toContain('13');
  });
});
