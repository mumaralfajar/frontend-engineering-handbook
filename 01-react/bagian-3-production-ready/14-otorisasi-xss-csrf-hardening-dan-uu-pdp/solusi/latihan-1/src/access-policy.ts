// File: src/access-policy.ts
export type Role = 'STAFF' | 'ADMIN' | 'OWNER';

const LEVEL: Record<Role, number> = {
  STAFF: 1,
  ADMIN: 2,
  OWNER: 3,
};

export function canAccessBooking({
  actorRole,
  actorTenant,
  bookingTenant,
  requiredRole,
}: {
  actorRole: Role;
  actorTenant: string;
  bookingTenant: string;
  requiredRole: Role;
}): boolean {
  if (actorTenant !== bookingTenant) {
    return false;
  }
  return LEVEL[actorRole] >= LEVEL[requiredRole];
}
