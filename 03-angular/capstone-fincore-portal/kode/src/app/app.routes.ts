// File: src/app/app.routes.ts
import type { CanDeactivateFn, Routes } from '@angular/router';
import type { TransferComponent } from './features/transfer/transfer.component';

export const unsavedDraftGuard: CanDeactivateFn<TransferComponent> = (
  component
) => {
  return !component.hasUnsavedDraft();
};

export const routes: Routes = [
  { path: '', redirectTo: 'cif', pathMatch: 'full' },
  {
    path: 'cif',
    loadComponent: () =>
      import('./features/cif-search/cif-search.component').then(
        (m) => m.CifSearchComponent
      ),
  },
  {
    path: 'cif/:cif',
    loadComponent: () =>
      import('./features/cif-detail/cif-detail.component').then(
        (m) => m.CifDetailComponent
      ),
  },
  {
    path: 'transfer',
    canDeactivate: [unsavedDraftGuard],
    loadComponent: () =>
      import('./features/transfer/transfer.component').then(
        (m) => m.TransferComponent
      ),
  },
  {
    path: 'mutations',
    loadComponent: () =>
      import('./features/mutations/mutation-queue.component').then(
        (m) => m.MutationQueueComponent
      ),
  },
];
