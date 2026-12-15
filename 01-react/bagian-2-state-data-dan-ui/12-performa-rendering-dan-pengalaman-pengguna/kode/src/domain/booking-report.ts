// File: src/domain/booking-report.ts
export interface BookingReportRow {
  id: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  totalRupiah: number;
}

export function generateBookings(count = 5000): BookingReportRow[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `AR-${String(idx + 1).padStart(4, '0')}`,
    customerName: `Pelanggan #${idx + 1}`,
    customerPhone: `08123456${String(1000 + (idx % 9000))}`,
    serviceName: idx % 2 === 0 ? 'Potong & Cuci Premium' : 'Creambath Aromaterapi',
    totalRupiah: idx % 2 === 0 ? 120000 : 185000,
  }));
}

export function maskPhoneNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 8) {
    return rawPhone;
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildBookingsCsv(rows: readonly BookingReportRow[]): string {
  const header = 'id,pelanggan,telepon,layanan,total_rupiah';
  const lines = rows.map((row) =>
    [
      escapeCsvCell(row.id),
      escapeCsvCell(row.customerName),
      escapeCsvCell(maskPhoneNumber(row.customerPhone)),
      escapeCsvCell(row.serviceName),
      String(row.totalRupiah),
    ].join(','),
  );
  return [header, ...lines].join('\r\n');
}

export interface WebVitalsSample {
  lcpMs: number;
  inpMs: number;
  cls: number;
}

export function evaluateWebVitals(sample: WebVitalsSample): {
  lcpOk: boolean;
  inpOk: boolean;
  clsOk: boolean;
  allGood: boolean;
} {
  const lcpOk = sample.lcpMs <= 2500;
  const inpOk = sample.inpMs <= 200;
  const clsOk = sample.cls <= 0.1;
  return {
    lcpOk,
    inpOk,
    clsOk,
    allGood: lcpOk && inpOk && clsOk,
  };
}
