// File: src/contracts/openapi-booking-dto.ts
export interface BookingDto {
  booking_id: string;
  tenant_slug: string;
  customer_name: string;
  customer_phone: string;
  service_title: string;
  staff_name: string;
  total_idr: number;
  start_iso_utc: string;
  status_code: 'WAITING' | 'CHECKED_IN' | 'DONE';
}

export interface PaginatedBookingsDto {
  items: BookingDto[];
  page: number;
  total_pages: number;
}

export interface ProblemDetailsDto {
  type?: string;
  title: string;
  status: number;
  detail?: string;
}
