// File: src/acl-mapper.ts
export type IndonesiaZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

export interface InvoiceDomain {
  readonly invoiceId: string;
  readonly merchantName: string;
  readonly amountIdr: number;
  readonly amountText: string;
  readonly issuedAtUtc: string;
  readonly issuedAtLocal: string;
}

const ZONE_CODE: Record<IndonesiaZone, string> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function mapInvoiceFromUnknownDto(
  rawDto: unknown,
  zone: IndonesiaZone = 'Asia/Jakarta',
): InvoiceDomain {
  if (!isPlainObject(rawDto)) {
    throw new TypeError('Payload DTO faktur wajib berupa objek JSON.');
  }

  const { invoice_id, merchant_name, amount_idr, issued_at_utc } = rawDto;
  if (typeof invoice_id !== 'string' || invoice_id.trim().length === 0) {
    throw new TypeError('Field invoice_id wajib string non-kosong.');
  }
  if (typeof merchant_name !== 'string' || merchant_name.trim().length === 0) {
    throw new TypeError('Field merchant_name wajib string non-kosong.');
  }
  if (typeof amount_idr !== 'number' || !Number.isSafeInteger(amount_idr) || amount_idr < 0) {
    throw new RangeError('Field amount_idr wajib integer Rupiah >= 0.');
  }
  if (typeof issued_at_utc !== 'string' || Number.isNaN(Date.parse(issued_at_utc))) {
    throw new RangeError('Field issued_at_utc wajib string ISO-8601 UTC valid.');
  }

  const amountText = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount_idr);

  const localTime = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: zone,
  }).format(new Date(issued_at_utc));

  return {
    invoiceId: invoice_id.trim(),
    merchantName: merchant_name.trim(),
    amountIdr: amount_idr,
    amountText,
    issuedAtUtc: issued_at_utc,
    issuedAtLocal: `${localTime} ${ZONE_CODE[zone]}`,
  };
}
