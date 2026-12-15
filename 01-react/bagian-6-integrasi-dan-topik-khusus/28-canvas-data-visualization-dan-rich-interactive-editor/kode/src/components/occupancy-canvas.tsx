// File: src/components/occupancy-canvas.tsx
import { useCallback } from 'react';
import { drawOccupancyChart, type HourlyOccupancy } from '../canvas/queue-chart.ts';

export function OccupancyCanvas({
  data,
  onCleanup,
}: {
  data: readonly HourlyOccupancy[];
  onCleanup?: () => void;
}) {
  const canvasRef = useCallback(
    (node: HTMLCanvasElement | null) => {
      if (!node) return;
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      drawOccupancyChart(node, data, dpr);
      return () => {
        onCleanup?.();
      };
    },
    [data, onCleanup],
  );

  return (
    <figure>
      <canvas
        ref={canvasRef}
        aria-label="Grafik okupansi antrean per jam"
        style={{ width: '100%', maxWidth: '480px', height: '160px', border: '1px solid #cbd5e1' }}
      />
      <figcaption>Okupansi jam sibuk: {data.map((d) => `${d.hourLabel} (${d.count})`).join(', ')}</figcaption>
    </figure>
  );
}
