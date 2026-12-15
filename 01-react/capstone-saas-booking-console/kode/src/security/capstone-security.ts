// File: src/security/capstone-security.ts
import DOMPurify from 'dompurify';
import type { TenantRole, TenantSlug } from '../domain/antrerapi-data.ts';

export type CapstoneAction = 'VIEW_QUEUE' | 'CHECKIN' | 'EXPORT_PII' | 'MANAGE_BILLING';

const ROLE_ACTIONS: Record<TenantRole, readonly CapstoneAction[]> = {
  STAFF: ['VIEW_QUEUE', 'CHECKIN'],
  ADMIN: ['VIEW_QUEUE', 'CHECKIN', 'EXPORT_PII'],
  OWNER: ['VIEW_QUEUE', 'CHECKIN', 'EXPORT_PII', 'MANAGE_BILLING'],
};

export function canPerformCapstoneAction(
  subject: { role: TenantRole; tenantSlug: TenantSlug },
  action: CapstoneAction,
  targetTenantSlug: TenantSlug,
): boolean {
  if (!subject.tenantSlug.trim() || subject.tenantSlug !== targetTenantSlug) {
    return false;
  }
  return ROLE_ACTIONS[subject.role]?.includes(action) ?? false;
}

export function sanitizeCapstoneNote(dirtyHtml: string): string {
  return DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'p', 'br'],
    ALLOWED_ATTR: [],
  });
}

export function maskCapstoneNik(rawNik: string, role: TenantRole): string {
  if (role === 'OWNER') {
    return rawNik;
  }
  const digits = rawNik.replace(/\D/g, '');
  if (digits.length < 12) {
    return '****';
  }
  return `${digits.slice(0, 4)}${'*'.repeat(digits.length - 8)}${digits.slice(-4)}`;
}
