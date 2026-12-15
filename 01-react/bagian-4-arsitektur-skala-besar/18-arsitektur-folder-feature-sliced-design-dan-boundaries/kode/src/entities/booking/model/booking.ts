// File: src/entities/booking/model/booking.ts
export interface Booking {
  id: string;
  customerName: string;
  totalRupiah: number;
  status: 'MENUNGGU' | 'CHECKIN';
}
