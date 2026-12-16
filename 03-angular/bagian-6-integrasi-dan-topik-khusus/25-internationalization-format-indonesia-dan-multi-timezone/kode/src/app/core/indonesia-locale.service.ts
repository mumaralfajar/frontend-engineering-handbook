// File: src/app/core/indonesia-locale.service.ts
import { Injectable } from '@angular/core';

export type IndonesiaTimezone = 'WIB' | 'WITA' | 'WIT';

const ZONE_MAP: Record<IndonesiaTimezone, string> = {
  WIB: 'Asia/Jakarta',
  WITA: 'Asia/Makassar',
  WIT: 'Asia/Jayapura',
};

@Injectable({ providedIn: 'root' })
export class IndonesiaLocaleService {
  formatIdr(amount: number): string {
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new Error('BR-02: Nominal rupiah harus berupa bilangan bulat non-negatif.');
    }
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  formatTimezone(isoUtc: string, zone: IndonesiaTimezone): string {
    const date = new Date(isoUtc);
    if (Number.isNaN(date.getTime())) {
      throw new Error('Timestamp ISO-8601 tidak valid.');
    }
    const formatted = new Intl.DateTimeFormat('id-ID', {
      timeZone: ZONE_MAP[zone],
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
    return `${formatted} ${zone}`;
  }

  parseRupiahInput(raw: string): number {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return 0;
    const parsed = Number.parseInt(digits, 10);
    if (!Number.isSafeInteger(parsed)) {
      throw new Error('BR-02: Nominal melebihi batas aman integer.');
    }
    return parsed;
  }
}
