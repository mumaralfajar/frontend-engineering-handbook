// File: src/csv-builder.ts
export interface CsvRow {
  id: string;
  customerName: string;
  phone: string;
  totalRupiah: number;
}

function escapeCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 8 ? `${digits.slice(0, 4)}-****-${digits.slice(-4)}` : phone;
}

export function buildCsv(rows: readonly CsvRow[]): string {
  const header = 'id,customer,phone,total_rupiah';
  const body = rows.map((row) =>
    [
      escapeCell(row.id),
      escapeCell(row.customerName),
      escapeCell(maskPhone(row.phone)),
      String(row.totalRupiah),
    ].join(','),
  );
  return [header, ...body].join('\r\n');
}
