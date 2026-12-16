// File: src/app/core/auth.guards.ts
import { inject } from '@angular/core';
import type { CanActivateFn, CanMatchFn } from '@angular/router';
import { AuthSessionService, type FinCoreRole } from './auth-session.service';

export const authCanActivateGuard: CanActivateFn = () => {
  return inject(AuthSessionService).isAuthenticated();
};

export function roleCanMatchGuard(requiredRole: FinCoreRole): CanMatchFn {
  return () => {
    const session = inject(AuthSessionService).session();
    return session?.role === requiredRole;
  };
}
