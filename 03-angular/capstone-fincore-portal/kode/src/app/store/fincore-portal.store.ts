// File: src/app/store/fincore-portal.store.ts
import { computed } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import type { FinCoreMutationDomain } from '../core/fincore-http.interceptor';

export interface FinCorePortalState {
  readonly mutations: readonly FinCoreMutationDomain[];
  readonly batchIngestCount: number;
  readonly lastError: string | null;
}

const initialState: FinCorePortalState = {
  mutations: [],
  batchIngestCount: 0,
  lastError: null,
};

export const FinCorePortalStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ mutations }) => ({
    pendingCount: computed(
      () => mutations().filter((m) => m.status === 'pending').length
    ),
    totalPendingIdr: computed(() =>
      mutations()
        .filter((m) => m.status === 'pending')
        .reduce((sum, m) => sum + m.amountIdr, 0)
    ),
  })),
  withMethods((store) => ({
    setInitialSnapshot(snapshot: readonly FinCoreMutationDomain[]): void {
      const sorted = [...snapshot].sort((a, b) => a.sequenceNo - b.sequenceNo);
      patchState(store, {
        mutations: sorted,
        batchIngestCount: 1,
        lastError: null,
      });
    },

    ingestMutationBatch(batch: readonly FinCoreMutationDomain[]): void {
      if (batch.length === 0) return;
      const seen = new Set(store.mutations().map((m) => m.sequenceNo));
      const fresh = batch.filter((m) => !seen.has(m.sequenceNo));
      if (fresh.length === 0) return;
      const merged = [...store.mutations(), ...fresh].sort(
        (a, b) => a.sequenceNo - b.sequenceNo
      );
      patchState(store, {
        mutations: merged,
        batchIngestCount: store.batchIngestCount() + 1,
      });
    },

    approveMutation(txId: string, checkerId: string): boolean {
      const target = store.mutations().find((m) => m.id === txId);
      if (!target || target.status !== 'pending') {
        patchState(store, {
          lastError: 'Transaksi tidak ditemukan atau sudah diotorisasi.',
        });
        return false;
      }
      if (target.makerId === checkerId) {
        patchState(store, {
          lastError:
            'BR-01: Maker tidak boleh menyetujui transaksi buatannya sendiri.',
        });
        return false;
      }
      patchState(store, {
        mutations: store
          .mutations()
          .map((m) => (m.id === txId ? { ...m, status: 'approved' } : m)),
        lastError: null,
      });
      return true;
    },
  }))
);
