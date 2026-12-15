// File: test/fsd-boundaries.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app/app.tsx';
import { detectDependencyCycle, validateFsdImport } from '../src/shared/lib/index.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 18 · Feature-Sliced Design (FSD) & Boundaries', () => {
  it('menjalankan alur check-in di atas struktur layer FSD app -> pages -> widgets -> features -> entities -> shared', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('heading', { name: /Papan Antrean/ })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Check-in AR-101' }));

    expect(screen.getByTestId('fsd-status-AR-101').textContent).toBe('CHECKIN');
    expect(screen.getByRole('status').textContent).toContain('AR-101 berhasil check-in');
  });

  it('menolak import melompati layer ke atas, cross-slice, dan deep import tanpa Public API', () => {
    const upward = validateFsdImport({
      fromLayer: 'entities',
      fromSlice: 'booking',
      toLayer: 'features',
      toSlice: 'checkin-booking',
      toSubpath: [],
    });
    expect(upward.allowed).toBe(false);
    expect(upward.reason).toContain('arah layer');

    const crossSlice = validateFsdImport({
      fromLayer: 'features',
      fromSlice: 'checkin-booking',
      toLayer: 'features',
      toSlice: 'billing',
      toSubpath: [],
    });
    expect(crossSlice.allowed).toBe(false);

    const deepImport = validateFsdImport({
      fromLayer: 'widgets',
      fromSlice: 'queue-board',
      toLayer: 'entities',
      toSlice: 'booking',
      toSubpath: ['model', 'booking.ts'],
    });
    expect(deepImport.allowed).toBe(false);
    expect(deepImport.reason).toContain('Public API');

    const valid = validateFsdImport({
      fromLayer: 'widgets',
      fromSlice: 'queue-board',
      toLayer: 'entities',
      toSlice: 'booking',
      toSubpath: [],
    });
    expect(valid.allowed).toBe(true);
  });

  it('mendeteksi circular dependency pada graf modul', () => {
    const cycle = detectDependencyCycle({
      'entities/booking': ['shared/lib'],
      'features/checkin': ['entities/booking', 'features/billing'],
      'features/billing': ['features/checkin'],
      'shared/lib': [],
    });
    expect(cycle).toEqual(['features/checkin', 'features/billing', 'features/checkin']);
    expect(
      detectDependencyCycle({
        'widgets/board': ['features/checkin'],
        'features/checkin': ['entities/booking'],
        'entities/booking': [],
      }),
    ).toBeNull();
  });
});
