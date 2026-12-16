// File: src/app/app.routes.ts
import type { CanDeactivateFn, Routes } from '@angular/router';
import { checkerPortalCanMatch } from './core/checker-portal.guard';
import { featureFlagCanMatch } from './core/feature-flag.guard';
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
  {
    path: 'checker-approval',
    canMatch: [checkerPortalCanMatch],
    loadComponent: () =>
      import('./features/mutations/mutation-queue.component').then(
        (m) => m.MutationQueueComponent
      ),
  },
  {
    path: 'outbox',
    canMatch: [featureFlagCanMatch('offlineOutbox')],
    loadComponent: () =>
      import('./libs/outbox/feature/outbox-status.component').then(
        (m) => m.OutboxStatusComponent
      ),
  },
  {
    path: 'approval-grid',
    loadComponent: () =>
      import('./libs/approval/feature/approval-grid.component').then(
        (m) => m.ApprovalGridComponent
      ),
  },
];
