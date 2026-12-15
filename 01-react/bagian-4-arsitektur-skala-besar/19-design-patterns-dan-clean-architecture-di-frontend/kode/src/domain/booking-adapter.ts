// File: src/domain/booking-adapter.ts
export interface LegacyBookingDto {
  booking_id: string;
  customer_name: string;
  customer_phone: string;
  slot_time: string;
  total_idr: number;
}

export interface BookingDomainModel {
  id: string;
  customerName: string;
  maskedPhone: string;
  slotTime: string;
  baseRupiah: number;
}

function maskPhoneBr05(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 10) {
    return '****';
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

/**
 * Adapter / Anti-Corruption Layer: memetakan DTO snake_case API
 * ke model domain UI yang aman (BR-02 integer IDR, BR-05 masking telepon).
 */
export function adaptBookingDtoToDomain(dto: LegacyBookingDto): BookingDomainModel {
  return {
    id: dto.booking_id,
    customerName: dto.customer_name,
    maskedPhone: maskPhoneBr05(dto.customer_phone),
    slotTime: dto.slot_time,
    baseRupiah: Math.round(dto.total_idr),
  };
}
