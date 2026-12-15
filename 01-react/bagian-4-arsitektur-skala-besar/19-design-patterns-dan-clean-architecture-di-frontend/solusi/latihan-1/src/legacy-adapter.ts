// File: src/legacy-adapter.ts
export interface RawBookingDto {
  booking_id: string;
  customer_phone: string;
  total_idr: number;
}

export function mapLegacyBookingDto(dto: RawBookingDto) {
  const digits = dto.customer_phone.replace(/\D/g, '');
  const maskedPhone =
    digits.length < 10 ? '****' : `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
  return {
    id: dto.booking_id,
    maskedPhone,
    totalRupiah: Math.round(dto.total_idr),
  };
}
