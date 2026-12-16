// File: src/role-guard.ts

export function canMatchRole(requiredRole: string, currentRole: string): boolean {
  return requiredRole === currentRole;
}
