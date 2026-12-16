// File: src/app/app.routes.ts
import { inject } from '@angular/core';
import type {
  CanDeactivateFn,
  CanMatchFn,
  ResolveFn,
  Routes,
} from '@angular/router';
import { PortalRoleService } from './portal-role.service';
import type { TransfersComponent } from './transfers.component';

export const makerOnlyGuard: CanMatchFn = () => {
  const roleSvc = inject(PortalRoleService);
  return roleSvc.currentRole() === 'TELLER_MAKER';
};

export const draftGuard: CanDeactivateFn<TransfersComponent> = (component) => {
  if (!component.hasDraft()) return true;
  return false;
};

export const tierResolver: ResolveFn<string> = (route) => {
  const cif = route.paramMap.get('cif') ?? '';
  return cif.endsWith('1') ? 'PRIORITAS' : 'REGULER';
};

export const routes: Routes = [
  { path: '', redirectTo: 'customers', pathMatch: 'full' },
  {
    path: 'customers',
    loadComponent: () =>
      import('./customers.component').then((m) => m.CustomersComponent),
  },
  {
    path: 'customers/:cif',
    resolve: { tier: tierResolver },
    loadComponent: () =>
      import('./customer-detail.component').then((m) => m.CustomerDetailComponent),
  },
  {
    path: 'transfers',
    canMatch: [makerOnlyGuard],
    canDeactivate: [draftGuard],
    loadComponent: () =>
      import('./transfers.component').then((m) => m.TransfersComponent),
  },
];
