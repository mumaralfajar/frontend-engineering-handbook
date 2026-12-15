// File: test/rendering-perf.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useCallback, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  RevenueSummaryCard,
  VirtualBookingTable,
} from '../src/components/virtual-booking-table.tsx';
import {
  buildBookingsCsv,
  evaluateWebVitals,
  generateBookings,
} from '../src/domain/booking-report.ts';
import { runCsvExport, type CsvWorkerLike } from '../src/lib/run-csv-export.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 12 · Performa rendering, virtualization & Web Worker', () => {
  it('hanya me-render kurang dari 30 node DOM dari 5.000 baris transaksi', () => {
    const rows = generateBookings(5000);
    render(<VirtualBookingTable rows={rows} />);

    const renderedRows = screen.getAllByTestId('virtual-row');
    expect(renderedRows.length).toBeGreaterThan(0);
    expect(renderedRows.length).toBeLessThan(30);
  });

  it('mengisolasi re-render RevenueSummaryCard memakai memo + useCallback saat state catatan berubah', async () => {
    const user = userEvent.setup();
    const rows = generateBookings(10);
    let summaryRenders = 0;

    function MemoHarness() {
      const [note, setNote] = useState('');
      const handleExport = useCallback(() => {}, []);
      const handleRenderCount = useCallback(() => {
        summaryRenders += 1;
      }, []);
      return (
        <div>
          <input
            aria-label="Catatan"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <RevenueSummaryCard
            rows={rows}
            onExport={handleExport}
            onRenderCount={handleRenderCount}
          />
        </div>
      );
    }

    render(<MemoHarness />);
    expect(summaryRenders).toBe(1);

    await user.type(screen.getByLabelText('Catatan'), 'Halo');
    expect(summaryRenders).toBe(1);
  });

  it('menjalankan ekspor CSV via Web Worker dengan telepon ter-mask dan integer IDR', async () => {
    const rows = generateBookings(3);
    let terminated = false;

    const result = await runCsvExport(rows, () => {
      const fakeWorker: CsvWorkerLike = {
        onmessage: null,
        onerror: null,
        postMessage: (data) => {
          const csv = buildBookingsCsv(data);
          fakeWorker.onmessage?.({
            data: { csv, rowCount: data.length },
          } as MessageEvent<{ csv: string; rowCount: number }>);
        },
        terminate: () => {
          terminated = true;
        },
      };
      return fakeWorker;
    });

    expect(terminated).toBe(true);
    expect(result.rowCount).toBe(3);
    expect(result.csv).toContain('0812-****-1000');
    expect(result.csv).toContain('120000');
  });

  it('mengevaluasi anggaran Core Web Vitals LCP, INP, dan CLS', () => {
    expect(evaluateWebVitals({ lcpMs: 1800, inpMs: 140, cls: 0.04 }).allGood).toBe(true);
    expect(evaluateWebVitals({ lcpMs: 3100, inpMs: 250, cls: 0.2 }).allGood).toBe(false);
  });
});
