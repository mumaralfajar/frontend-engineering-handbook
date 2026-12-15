// File: src/workers/csv-export.worker.ts
import { buildBookingsCsv, type BookingReportRow } from '../domain/booking-report.ts';

interface WorkerScopeLike {
  onmessage: ((event: MessageEvent<readonly BookingReportRow[]>) => void) | null;
  postMessage: (message: { csv: string; rowCount: number }) => void;
}

const workerScope = self as unknown as WorkerScopeLike;

workerScope.onmessage = (event: MessageEvent<readonly BookingReportRow[]>) => {
  const rows = event.data;
  const csv = buildBookingsCsv(rows);
  workerScope.postMessage({ csv, rowCount: rows.length });
};
