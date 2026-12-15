// File: src/hooks/use-booking-filter.ts
import { useMemo, useState } from 'react';

export interface QueueItem {
  id: string;
  customerName: string;
  serviceName: string;
  totalRupiah: number;
  status: 'MENUNGGU' | 'CHECKIN';
}

export function useBookingFilter(items: readonly QueueItem[]) {
  const [statusFilter, setStatusFilter] = useState<'SEMUA' | 'MENUNGGU' | 'CHECKIN'>('SEMUA');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'SEMUA' && item.status !== statusFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.customerName.toLowerCase().includes(q) ||
        item.serviceName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, searchQuery]);

  function resetFilters() {
    setStatusFilter('SEMUA');
    setSearchQuery('');
  }

  return {
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    filteredItems,
    resetFilters,
  };
}
