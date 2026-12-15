// File: src/lib/run-csv-export.ts
import type { BookingReportRow } from '../domain/booking-report.ts';

export interface CsvExportResult {
  csv: string;
  rowCount: number;
}

export interface CsvWorkerLike {
  onmessage: ((event: MessageEvent<CsvExportResult>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage: (data: readonly BookingReportRow[]) => void;
  terminate: () => void;
}

export type WorkerFactory = () => CsvWorkerLike;

function defaultWorkerFactory(): CsvWorkerLike {
  return new Worker(new URL('../workers/csv-export.worker.ts', import.meta.url), {
    type: 'module',
  });
}

export function runCsvExport(
  rows: readonly BookingReportRow[],
  createWorker: WorkerFactory = defaultWorkerFactory,
): Promise<CsvExportResult> {
  return new Promise((resolve, reject) => {
    const worker = createWorker();

    worker.onmessage = (event) => {
      worker.terminate();
      resolve(event.data);
    };

    worker.onerror = (error) => {
      worker.terminate();
      reject(new Error(error.message || 'Ekspor CSV di Web Worker gagal.'));
    };

    try {
      worker.postMessage(rows);
    } catch (err) {
      worker.terminate();
      reject(err instanceof Error ? err : new Error('Gagal mengirim data ke Web Worker.'));
    }
  });
}
