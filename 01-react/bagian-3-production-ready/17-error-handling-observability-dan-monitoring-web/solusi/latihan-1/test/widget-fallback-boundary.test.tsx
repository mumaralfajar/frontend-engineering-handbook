// File: test/widget-fallback-boundary.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WidgetFallbackBoundary } from '../src/widget-fallback-boundary.tsx';

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

function Bomb({ boom }: { boom: boolean }) {
  if (boom) throw new Error('Koneksi widget terputus.');
  return <p>Widget sehat.</p>;
}

function Harness() {
  const [boom, setBoom] = useState(true);
  return (
    <WidgetFallbackBoundary title="Antrean" onReset={() => setBoom(false)}>
      <Bomb boom={boom} />
    </WidgetFallbackBoundary>
  );
}

describe('Latihan 1 · WidgetFallbackBoundary', () => {
  it('menampilkan fallback aksesibel lalu pulih saat tombol retry diklik', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<Harness />);

    expect(screen.getByRole('alert').textContent).toContain('Antrean gagal dimuat');
    await user.click(screen.getByRole('button', { name: 'Coba muat ulang' }));
    expect(screen.getByText('Widget sehat.')).toBeTruthy();
  });
});
