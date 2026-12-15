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

export interface ConsoleMenuItem {
  id: string;
  label: string;
  requiredAction: SecurityAction;
}

const ROLE_ACTIONS: Record<TenantRole, readonly SecurityAction[]> = {
  STAFF: ['VIEW_QUEUE', 'CHECKIN'],
  ADMIN: ['VIEW_QUEUE', 'CHECKIN', 'EXPORT_PII'],
  OWNER: ['VIEW_QUEUE', 'CHECKIN', 'EXPORT_PII', 'MANAGE_BILLING'],
};

const ALL_MENU_ITEMS: readonly ConsoleMenuItem[] = [
  { id: 'queue', label: 'Antrean Hari Ini', requiredAction: 'VIEW_QUEUE' },
  { id: 'export', label: 'Ekspor Rekap PII', requiredAction: 'EXPORT_PII' },
  { id: 'billing', label: 'Penagihan Outlet', requiredAction: 'MANAGE_BILLING' },
];

/**
 * Evaluasi RBAC + ABAC untuk UX UI (menyembunyikan kontrol tidak relevan).
 * Batas otorisasi sesungguhnya wajib tetap ditegakkan di backend/BFF.
 */
export function canPerformAction(
  subject: AuthSubject,
  action: SecurityAction,
  resource: TenantResource,
): boolean {
  const actorTenant = subject.tenantSlug.trim();
  const targetTenant = resource.tenantSlug.trim();
  if (!actorTenant || !targetTenant || actorTenant !== targetTenant) {
    return false;
  }
  return ROLE_ACTIONS[subject.role]?.includes(action) ?? false;
}

export function getVisibleMenuItems(
  subject: AuthSubject,
  resource: TenantResource,
): readonly ConsoleMenuItem[] {
  return ALL_MENU_ITEMS.filter((item) => canPerformAction(subject, item.requiredAction, resource));
}
