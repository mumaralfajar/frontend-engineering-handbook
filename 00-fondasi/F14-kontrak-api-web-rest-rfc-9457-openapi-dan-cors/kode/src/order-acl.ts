// File: src/order-acl.ts
import type { components } from './generated/api-schema.d.ts';

export type OrderWireDto = components['schemas']['OrderDto'];
export type OrderStatus = OrderWireDto['status'];
export type IndonesiaTimeZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

export interface OrderDomainModel {
  readonly orderId: string;
  readonly customerName: string;
  readonly totalIdr: number;
  readonly formattedTotalIdr: string;
  readonly createdAtUtc: string;
  readonly createdAtLocal: string;
  readonly timeZoneLabel: string;
  readonly status: OrderStatus;
}

const TIMEZONE_LABELS: Record<IndonesiaTimeZone, string> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isOrderWireDto(value: unknown): value is OrderWireDto {
  if (!isPlainObject(value)) return false;
  return (
    typeof value.order_id === 'string' &&
    value.order_id.trim().length > 0 &&
    typeof value.customer_name === 'string' &&
    value.customer_name.trim().length > 0 &&
    typeof value.total_idr === 'number' &&
    Number.isSafeInteger(value.total_idr) &&
    value.total_idr >= 0 &&
    typeof value.created_at_utc === 'string' &&
    !Number.isNaN(Date.parse(value.created_at_utc)) &&
    (value.status === 'pending' || value.status === 'paid' || value.status === 'cancelled')
  );
}

export function formatUtcToIndonesiaZone(
  isoUtc: string,
  timeZone: IndonesiaTimeZone = 'Asia/Jakarta',
): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Timestamp UTC tidak valid: "${isoUtc}"`);
  }
  const formatted = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(date);
  return `${formatted} ${TIMEZONE_LABELS[timeZone]}`;
}

export function mapOrderDtoToDomain(
  dto: Readonly<OrderWireDto>,
  timeZone: IndonesiaTimeZone = 'Asia/Jakarta',
): OrderDomainModel {
  if (!isOrderWireDto(dto)) {
    throw new TypeError('Payload OrderWireDto tidak memenuhi kontrak domain.');
  }
  const formattedTotalIdr = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(dto.total_idr);

  return {
    orderId: dto.order_id,
    customerName: dto.customer_name.trim(),
    totalIdr: dto.total_idr,
    formattedTotalIdr,
    createdAtUtc: dto.created_at_utc,
    createdAtLocal: formatUtcToIndonesiaZone(dto.created_at_utc, timeZone),
    timeZoneLabel: TIMEZONE_LABELS[timeZone],
    status: dto.status,
  };
}
