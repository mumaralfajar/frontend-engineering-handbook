// File: src/routes/bookings-page.tsx
import {
  Form,
  Link,
  useLoaderData,
  useSearchParams,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import {
  checkInBooking,
  getFilteredBookings,
  parseBookingSearch,
  type BookingItem,
  type BookingSearchQuery,
} from '../domain/booking-data.ts';

interface BookingsLoaderData {
  readonly query: BookingSearchQuery;
  readonly items: readonly BookingItem[];
}

export function bookingsLoader({ request }: LoaderFunctionArgs): BookingsLoaderData {
  const url = new URL(request.url);
  const query = parseBookingSearch(url.searchParams);
  return {
    query,
    items: getFilteredBookings(query),
  };
}

export async function bookingsAction({ request }: ActionFunctionArgs): Promise<{ readonly ok: boolean }> {
  const formData = await request.formData();
  const bookingId = String(formData.get('bookingId') ?? '');
  return { ok: checkInBooking(bookingId) };
}

export function BookingsPage() {
  const { query, items } = useLoaderData<BookingsLoaderData>();
  const [searchParams, setSearchParams] = useSearchParams();

  const updateParam = (key: 'status' | 'staff', val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val.length === 0 || val === 'all') {
      next.delete(key);
    } else {
      next.set(key, val);
    }
    setSearchParams(next);
  };

  return (
    <section aria-label="Daftar Booking">
      <div style={{ display: 'flex', gap: '0.75rem', margin: '1rem 0' }}>
        <label>
          Status{' '}
          <select
            aria-label="Filter status"
            value={query.status}
            onChange={(e) => updateParam('status', e.currentTarget.value)}
          >
            <option value="all">Semua</option>
            <option value="waiting">Menunggu</option>
            <option value="checked-in">Hadir</option>
          </select>
        </label>
        <label>
          Staf{' '}
          <select
            aria-label="Filter staf"
            value={query.staff}
            onChange={(e) => updateParam('staff', e.currentTarget.value)}
          >
            <option value="">Semua Staf</option>
            <option value="Andi">Andi</option>
            <option value="Rina">Rina</option>
          </select>
        </label>
      </div>

      <ul>
        {items.map((item) => (
          <li key={item.bookingId}>
            <Link to={`/bookings/${item.bookingId}`}>{item.customerName}</Link> — {item.serviceName} (Staf:{' '}
            {item.staffName}) [{item.status}]{' '}
            {item.status === 'waiting' ? (
              <Form method="post" style={{ display: 'inline' }}>
                <input type="hidden" name="bookingId" value={item.bookingId} />
                <button type="submit">Check-in {item.bookingId}</button>
              </Form>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
