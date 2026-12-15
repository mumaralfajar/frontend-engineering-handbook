// File: src/workers/csv-export.worker.ts
import { buildBookingsCsv, type BookingReportRow } from '../domain/booking-report.ts';

self.onmessage = (event: MessageEvent<readonly BookingReportRow[]>) => {
  const rows = event.data;
  const csv = buildBookingsCsv(rows);
  self.postMessage({ csv, rowCount: rows.length });
};
