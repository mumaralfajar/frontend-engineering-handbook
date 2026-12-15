// File: src/app.tsx
import { useCallback, useRef, useState } from 'react';
import { RevenueSummaryCard, VirtualBookingTable } from './components/virtual-booking-table.tsx';
import { generateBookings } from './domain/booking-report.ts';
import { runCsvExport } from './lib/run-csv-export.ts';

const REPORT_ROWS = generateBookings(5000);

export function App() {
  const [operatorNote, setOperatorNote] = useState('');
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const exportingRef = useRef(false);

  const handleExport = useCallback(() => {
    if (exportingRef.current) {
      return;
    }
    exportingRef.current = true;
    setExportStatus('Menjalankan ekspor CSV di Web Worker...');
    void runCsvExport(REPORT_ROWS)
      .then((res) => {
        setExportStatus(`CSV siap (${res.rowCount} baris, ${res.csv.length} karakter).`);
      })
      .catch((err: unknown) => {
        setExportStatus(err instanceof Error ? err.message : 'Ekspor gagal.');
      })
      .finally(() => {
        exportingRef.current = false;
      });
  }, []);

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 12 Performa Rendering &amp; Virtualization</h1>
        <label htmlFor="m12-note">Catatan cepat resepsionis:</label>{' '}
        <input
          id="m12-note"
          value={operatorNote}
          onChange={(e) => setOperatorNote(e.target.value)}
          placeholder="Mengetik di sini tidak me-render ulang ringkasan memo"
        />
      </header>

      <main>
        <RevenueSummaryCard rows={REPORT_ROWS} onExport={handleExport} />
        {exportStatus ? <p role="status">{exportStatus}</p> : null}
        <VirtualBookingTable rows={REPORT_ROWS} />
      </main>
    </div>
  );
}
