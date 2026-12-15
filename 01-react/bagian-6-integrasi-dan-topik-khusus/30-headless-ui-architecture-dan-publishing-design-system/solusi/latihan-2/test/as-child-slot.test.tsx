// File: test/as-child-slot.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AsChildSlot } from '../src/as-child-slot.tsx';

afterEach(() => cleanup());

describe('Latihan 2 — Primitif Slot asChild', () => {
  it('menggabungkan className dan atribut ARIA ke elemen anak tanpa wrapper DOM tambahan', () => {
    render(
      <AsChildSlot className="base-btn" aria-label="Buka Antrean">
        <a href="#queue" className="link-style">
          Antrean
        </a>
      </AsChildSlot>,
    );
    const link = screen.getByRole('link', { name: 'Buka Antrean' });
    expect(link.className).toBe('base-btn link-style');
  });
});
