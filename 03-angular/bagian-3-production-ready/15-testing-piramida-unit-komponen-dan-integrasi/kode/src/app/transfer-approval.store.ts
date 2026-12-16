// File: src/app/transfer-approval.store.ts
import { HttpClient } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';

export interface ApprovalItem {
  readonly id: string;
  readonly makerId: string;
  readonly amountIdr: number;
  readonly approved: boolean;
}

export interface ApprovalState {
  readonly items: readonly ApprovalItem[];
  readonly error: string | null;
}

export const TransferApprovalStore = signalStore(
  { providedIn: 'root' },
  withState<ApprovalState>({ items: [], error: null }),
  withComputed(({ items }) => ({
    pendingCount: computed(
      () => items().filter((item) => !item.approved).length
    ),
  })),
  withMethods((store, http = inject(HttpClient)) => ({
    async loadQueue(): Promise<void> {
      const items = await firstValueFrom(
        http.get<ApprovalItem[]>('/api/v1/approvals')
      );
      patchState(store, { items, error: null });
    },

    approve(txId: string, checkerId: string): boolean {
      const target = store.items().find((i) => i.id === txId);
      if (!target) return false;
      if (target.makerId === checkerId) {
        patchState(store, {
          error: 'BR-01: Maker dilarang menyetujui transaksi sendiri.',
        });
        return false;
      }
      patchState(store, {
        items: store
          .items()
          .map((i) => (i.id === txId ? { ...i, approved: true } : i)),
        error: null,
      });
      return true;
    },
  }))
);
