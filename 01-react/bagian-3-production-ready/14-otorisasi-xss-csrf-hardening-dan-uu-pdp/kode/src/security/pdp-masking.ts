// File: src/security/pdp-masking.ts
import type { TenantRole } from './access-policy.ts';

export function maskNik(rawNik: string, role: TenantRole = 'STAFF'): string {
  if (role === 'OWNER') {
    return rawNik;
  }
  const digits = rawNik.replace(/\D/g, '');
  if (digits.length < 12) {
    return '****';
  }
  return `${digits.slice(0, 4)}${'*'.repeat(digits.length - 8)}${digits.slice(-4)}`;
}

export function maskPhone(rawPhone: string, role: TenantRole = 'STAFF'): string {
  if (role === 'OWNER') {
    return rawPhone;
  }
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 10) {
    return '****';
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

export function maskBalance(amountRupiah: number, role: TenantRole = 'STAFF'): string {
  if (role === 'OWNER' || role === 'ADMIN') {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amountRupiah);
  }
  return 'Rp ***.***';
}

export function redactAuditPayload(payload: {
  bookingId: string;
  tenantSlug: string;
  nik?: string;
  phone?: string;
}) {
  return {
    bookingId: payload.bookingId,
    tenantSlug: payload.tenantSlug,
    ...(payload.nik ? { nikMasked: maskNik(payload.nik, 'STAFF') } : {}),
    ...(payload.phone ? { phoneMasked: maskPhone(payload.phone, 'STAFF') } : {}),
  };
}
