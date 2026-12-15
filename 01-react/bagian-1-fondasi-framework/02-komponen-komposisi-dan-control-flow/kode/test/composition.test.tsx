// File: test/composition.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App, INITIAL_BOOKINGS } from '../src/app.tsx';
import { BookingList } from '../src/components/booking-list.tsx';

afterEach(() => {
  cleanup();
});

describe('Modul 02 React · Komposisi, ref prop React 19 & Control Flow', () => {
  it('meneruskan ref langsung sebagai prop tanpa forwardRef dan memfilter dengan aman', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Fokus Cari' }));
    const searchBox = screen.getByLabelText('Cari antrean');
    expect(document.activeElement).toBe(searchBox);

    await user.type(searchBox, 'Siti');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText(/Siti Rahma/)).toBeTruthy();

    await user.clear(searchBox);
    await user.type(searchBox, 'TidakAda');
    expect(screen.getByTestId('empty-state').textContent).toContain('Tidak ada jadwal booking');
  });

  it('tidak membocorkan angka 0 saat pendingCount === 0 dan menjaga key item saat urutan berubah', async () => {
    const user = userEvent.setup();
    const checkedInOnly = INITIAL_BOOKINGS.map((entry) => ({
      ...entry,
      status: 'checked-in' as const,
    }));

    render(<App initialItems={checkedInOnly} />);
    expect(screen.queryByTestId('pending-badge')).toBeNull();
    expect(screen.getByRole('banner').textContent).not.toContain('0');

    // Uji penyisipan item baru di indeks 0 langsung pada BookingList dengan key={bookingId}
    cleanup();
    const { rerender } = render(<BookingList items={INITIAL_BOOKINGS} onCheckIn={() => {}} />);
    const noteSiti = screen.getByLabelText('Catatan resepsionis untuk Siti Rahma') as HTMLInputElement;
    await user.type(noteSiti, 'Minta kapster Andi');
    expect(noteSiti.value).toBe('Minta kapster Andi');

    rerender(
      <BookingList
        items={[
          { bookingId: 'BK-100', customerName: 'Dewi Baru', serviceName: 'Hair Spa', status: 'waiting' },
          ...INITIAL_BOOKINGS,
        ]}
        onCheckIn={() => {}}
      />,
    );
    expect(screen.getByText(/Dewi Baru/)).toBeTruthy();
    expect((screen.getByLabelText('Catatan resepsionis untuk Siti Rahma') as HTMLInputElement).value).toBe(
      'Minta kapster Andi',
    );
  });
});
