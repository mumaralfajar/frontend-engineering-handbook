// File: test/canvas-scheduler.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import { drawOccupancyChart } from '../src/canvas/queue-chart.ts';
import { OccupancyCanvas } from '../src/components/occupancy-canvas.tsx';
import { snapMinutesToGrid } from '../src/scheduler/slot-drag-engine.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 28 — Canvas, Snap-to-Grid & Keyboard Scheduler', () => {
  it('menggambar grafik Canvas 2D dengan skala DPR dan menjalankan ref cleanup saat unmount', () => {
    const fillRect = vi.fn();
    const clearRect = vi.fn();
    const scale = vi.fn();
    const save = vi.fn();
    const restore = vi.fn();

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillStyle: '',
      fillRect,
      clearRect,
      scale,
      save,
      restore,
    } as unknown as CanvasRenderingContext2D);

    const onCleanup = vi.fn();
    const { unmount } = render(
      <OccupancyCanvas data={[{ hourLabel: '08:00', count: 5 }]} onCleanup={onCleanup} />,
    );

    expect(fillRect).toHaveBeenCalledTimes(1);
    unmount();
    expect(onCleanup).toHaveBeenCalledTimes(1);

    const canvas = document.createElement('canvas');
    expect(drawOccupancyChart(canvas, [{ hourLabel: '09:00', count: 3 }], 2)).toBe(true);
    expect(canvas.width).toBe(960);
  });

  it('melakukan snap ke grid 15 menit dan memperbarui aria-live saat digeser', async () => {
    expect(snapMinutesToGrid(9 * 60 + 8)).toBe(9 * 60 + 15);

    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /geser \+15m \(sl-1\)/i }));
    expect(screen.getByTestId('time-SL-1').textContent).toBe('09:15 WIB');
    expect(screen.getByTestId('scheduler-live').textContent).toContain('09:15 WIB');
  });
});
