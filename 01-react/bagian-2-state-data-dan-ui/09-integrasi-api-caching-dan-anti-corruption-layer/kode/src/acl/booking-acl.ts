// File: src/acl/booking-acl.ts
import { z } from 'zod';
import type { PaginatedBookingsDto } from '../contracts/openapi-booking-dto.ts';

export type BookingStatus = 'MENUNGGU' | 'CHECKIN' | 'SELESAI';

export interface BookingEntity {
  id: string;
  tenantSlug: string;
  customerName: string;
  maskedPhone: string;
  serviceName: string;
  staffName: string;
  totalRupiah: number;
  startIsoUtc: string;
  status: BookingStatus;
}

export interface PaginatedBookingsPage {
  items: readonly BookingEntity[];
  page: number;
  totalPages: number;
}

export interface ApiProblemError {
  title: string;
  status: number;
  detail: string;
}

const bookingDtoSchema = z.object({
  booking_id: z.string({ error: 'booking_id wajib string.' }).min(1),
  tenant_slug: z.string({ error: 'tenant_slug wajib string.' }).min(1),
  customer_name: z.string({ error: 'customer_name wajib string.' }).min(1),
  customer_phone: z.string({ error: 'customer_phone wajib string.' }).min(8),
  service_title: z.string({ error: 'service_title wajib string.' }).min(1),
  staff_name: z.string({ error: 'staff_name wajib string.' }).min(1),
  total_idr: z.number({ error: 'total_idr wajib angka.' }).int().nonnegative(),
  start_iso_utc: z.string({ error: 'start_iso_utc wajib string.' }).min(1),
  status_code: z.enum(['WAITING', 'CHECKED_IN', 'DONE']),
});

const paginatedBookingsDtoSchema = z.object({
  items: z.array(bookingDtoSchema),
  page: z.number().int().positive(),
  total_pages: z.number().int().positive(),
});

const problemDetailsSchema = z.object({
  title: z.string().min(1),
  status: z.number().int(),
  detail: z.string().optional(),
});

const STATUS_MAP: Record<'WAITING' | 'CHECKED_IN' | 'DONE', BookingStatus> = {
  WAITING: 'MENUNGGU',
  CHECKED_IN: 'CHECKIN',
  DONE: 'SELESAI',
};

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

export function mapBookingPageDtoToDomain(rawPayload: unknown): PaginatedBookingsPage {
  const dto: PaginatedBookingsDto = paginatedBookingsDtoSchema.parse(rawPayload);
  return {
    page: dto.page,
    totalPages: dto.total_pages,
    items: dto.items.map((row) => ({
      id: row.booking_id,
      tenantSlug: row.tenant_slug,
      customerName: row.customer_name,
      maskedPhone: maskPhoneNumber(row.customer_phone),
      serviceName: row.service_title,
      staffName: row.staff_name,
      totalRupiah: row.total_idr,
      startIsoUtc: row.start_iso_utc,
      status: STATUS_MAP[row.status_code],
    })),
  };
}

export function parseProblemDetails(rawPayload: unknown, fallbackStatus: number): ApiProblemError {
  const parsed = problemDetailsSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      title: 'Permintaan gagal diproses',
      status: fallbackStatus,
      detail: `Server membalas status HTTP ${fallbackStatus}.`,
    };
  }
  return {
    title: parsed.data.title,
    status: parsed.data.status,
    detail: parsed.data.detail ?? parsed.data.title,
  };
}
