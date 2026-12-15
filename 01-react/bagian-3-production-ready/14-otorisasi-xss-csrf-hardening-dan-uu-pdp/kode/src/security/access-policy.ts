// File: src/security/access-policy.ts
export type TenantRole = 'OWNER' | 'ADMIN' | 'STAFF';
export type TenantSlug = 'salon-melati.antrerapi.test' | 'klinik-sehat.antrerapi.test';
export type SecurityAction = 'VIEW_QUEUE' | 'CHECKIN' | 'EXPORT_PII' | 'MANAGE_BILLING';

export interface AuthSubject {
  role: TenantRole;
  tenantSlug: TenantSlug;
}

export interface TenantResource {
  tenantSlug: TenantSlug;
}

const ROLE_ACTIONS: Record<TenantRole, readonly SecurityAction[]> = {
  STAFF: ['VIEW_QUEUE', 'CHECKIN'],
  ADMIN: ['VIEW_QUEUE', 'CHECKIN', 'EXPORT_PII'],
  OWNER: ['VIEW_QUEUE', 'CHECKIN', 'EXPORT_PII', 'MANAGE_BILLING'],
};

/**
 * Evaluasi RBAC + ABAC untuk UX UI (menyembunyikan kontrol tidak relevan).
 * Batas otorisasi sesungguhnya wajib tetap ditegakkan di backend/BFF.
 */
export function canPerformAction(
  subject: AuthSubject,
  action: SecurityAction,
  resource: TenantResource,
): boolean {
  if (subject.tenantSlug !== resource.tenantSlug) {
    return false;
  }
  return ROLE_ACTIONS[subject.role].includes(action);
}
