// File: src/domain/booking-data.ts
export type BookingStatus = 'waiting' | 'checked-in';

export interface BookingItem {
  readonly bookingId: string;
  readonly customerName: string;
  readonly staffName: string;
  readonly serviceName: string;
  readonly priceIdr: number;
  readonly status: BookingStatus;
}

export interface BookingSearchQuery {
  readonly status: 'all' | BookingStatus;
  readonly staff: string;
}

const SEED_BOOKINGS: readonly BookingItem[] = [
  {
    bookingId: 'BK-101',
    customerName: 'Siti Rahma',
    staffName: 'Andi',
    serviceName: 'Potong Rambut',
    priceIdr: 85_000,
    status: 'waiting',
  },
  {
    bookingId: 'BK-102',
    customerName: 'Budi Santoso',
    staffName: 'Rina',
    serviceName: 'Creambath Herbal',
    priceIdr: 120_000,
    status: 'checked-in',
  },
  {
    bookingId: 'BK-103',
    customerName: 'Dewi Lestari',
    staffName: 'Andi',
    serviceName: 'Hair Spa',
    priceIdr: 150_000,
    status: 'waiting',
  },
];

let store: BookingItem[] = SEED_BOOKINGS.map((item) => ({ ...item }));

export function resetBookingStore(): void {
  store = SEED_BOOKINGS.map((item) => ({ ...item }));
}

export function parseBookingSearch(searchParams: URLSearchParams): BookingSearchQuery {
  const rawStatus = searchParams.get('status');
  const status: BookingSearchQuery['status'] =
    rawStatus === 'waiting' || rawStatus === 'checked-in' ? rawStatus : 'all';
  const staff = (searchParams.get('staff') ?? '').trim();
  return { status, staff };
}

export function getFilteredBookings(query: BookingSearchQuery): readonly BookingItem[] {
  return store.filter((item) => {
    const statusOk = query.status === 'all' || item.status === query.status;
    const staffOk =
      query.staff.length === 0 || item.staffName.toLowerCase() === query.staff.toLowerCase();
    return statusOk && staffOk;
  });
}

export function findBookingById(bookingId: string): BookingItem | undefined {
  return store.find((item) => item.bookingId === bookingId);
}

export function checkInBooking(bookingId: string): boolean {
  const idx = store.findIndex((item) => item.bookingId === bookingId);
  if (idx === -1) return false;
  const current = store[idx];
  if (current === undefined) return false;
  store[idx] = { ...current, status: 'checked-in' };
  return true;
}
