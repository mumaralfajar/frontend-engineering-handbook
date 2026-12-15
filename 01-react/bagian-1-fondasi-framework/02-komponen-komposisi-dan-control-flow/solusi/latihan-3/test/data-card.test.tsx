// File: test/data-card.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { DataCard } from '../src/data-card.tsx';

afterEach(() => {
  cleanup();
});

test('DataCard menyusun slot toolbar, emptyFallback, dan children tanpa konfigurasi kaku', () => {
  render(
    <DataCard
      title="Layanan Salon"
      toolbar={<button type="button">Tambah Layanan</button>}
      emptyFallback={<p>Belum ada layanan terdaftar.</p>}
      isEmpty={true}
    >
      <p>Daftar layanan</p>
    </DataCard>,
  );

  expect(screen.getByRole('button', { name: 'Tambah Layanan' })).toBeTruthy();
  expect(screen.getByText('Belum ada layanan terdaftar.')).toBeTruthy();
  expect(screen.queryByText('Daftar layanan')).toBeNull();
});
