// File: src/hooks/use-booking-filter.ts
import { useState } from 'react';

export type BookingStatusFilter = 'all' | 'waiting' | 'checked-in';

export interface BookingRecord {
  readonly bookingId: string;
  readonly customerName: string;
  readonly tenantSlug: string;
  readonly status: 'waiting' | 'checked-in';
}

export function useBookingFilter(records: readonly BookingRecord[]) {
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatusFilter>('all');

  const q = searchText.trim().toLowerCase();
  const filtered = records.filter((rec) => {
    const matchesStatus = statusFilter === 'all' || rec.status === statusFilter;
    const matchesText = q.length === 0 || rec.customerName.toLowerCase().includes(q);
    return matchesStatus && matchesText;
  });

  const resetFilters = () => {
    setSearchText('');
    setStatusFilter('all');
  };

  return {
    searchText,
    setSearchText,
    statusFilter,
    setStatusFilter,
    filtered,
    resetFilters,
  };
}
