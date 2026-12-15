// File: src/canvas/queue-chart.ts
export interface HourlyOccupancy {
  readonly hourLabel: string;
  readonly count: number;
}

export function drawOccupancyChart(
  canvas: HTMLCanvasElement,
  data: readonly HourlyOccupancy[],
  dpr = 1,
): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const logicalWidth = 480;
  const logicalHeight = 160;
  canvas.width = logicalWidth * dpr;
  canvas.height = logicalHeight * dpr;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, logicalWidth, logicalHeight);

  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const barWidth = Math.floor((logicalWidth - 40) / Math.max(1, data.length));

  data.forEach((item, index) => {
    const barHeight = Math.round((item.count / maxCount) * 110);
    const x = 20 + index * barWidth;
    const y = logicalHeight - 24 - barHeight;
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(x + 4, y, Math.max(8, barWidth - 8), barHeight);
  });

  ctx.restore();
  return true;
}
