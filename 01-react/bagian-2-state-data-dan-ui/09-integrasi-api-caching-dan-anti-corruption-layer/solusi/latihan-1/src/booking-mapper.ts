// File: src/booking-mapper.ts
import { z } from 'zod';

const dtoSchema = z.object({
  booking_id: z.string({ error: 'booking_id wajib string.' }).min(1),
  customer_name: z.string({ error: 'customer_name wajib string.' }).min(1),
  total_idr: z.number({ error: 'total_idr wajib angka.' }).int().nonnegative(),
  status_code: z.enum(['WAITING', 'CHECKED_IN']),
});

export interface DomainBooking {
  id: string;
  customerName: string;
  totalRupiah: number;
  status: 'MENUNGGU' | 'CHECKIN';
}

export function mapBookingDto(raw: unknown): DomainBooking {
  const dto = dtoSchema.parse(raw);
  return {
    id: dto.booking_id,
    customerName: dto.customer_name,
    totalRupiah: dto.total_idr,
    status: dto.status_code === 'WAITING' ? 'MENUNGGU' : 'CHECKIN',
  };
}
