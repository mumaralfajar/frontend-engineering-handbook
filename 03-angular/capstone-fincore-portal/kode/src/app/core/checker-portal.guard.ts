// File: src/app/core/checker-portal.guard.ts
import { inject } from '@angular/core';
import type { CanMatchFn } from '@angular/router';
import { AuthSessionService } from './auth-session.service';

export const checkerPortalCanMatch: CanMatchFn = () => {
  return inject(AuthSessionService).session()?.role === 'CHECKER';
};
