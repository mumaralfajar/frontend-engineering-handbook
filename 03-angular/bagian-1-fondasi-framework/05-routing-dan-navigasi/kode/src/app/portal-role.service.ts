// File: src/app/portal-role.service.ts
import { Injectable, signal } from '@angular/core';

export type PortalRole = 'TELLER_MAKER' | 'SUPERVISOR_CHECKER' | 'AUDITOR_READONLY';

@Injectable({ providedIn: 'root' })
export class PortalRoleService {
  readonly currentRole = signal<PortalRole>('TELLER_MAKER');
}
