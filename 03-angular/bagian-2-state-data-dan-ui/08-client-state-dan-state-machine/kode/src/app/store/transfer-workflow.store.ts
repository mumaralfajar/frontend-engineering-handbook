// File: src/app/store/transfer-workflow.store.ts
import { computed } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { of, pipe, switchMap, tap } from 'rxjs';

export interface TransferDraft {
  readonly id: string;
  readonly makerId: string;
  readonly amountIdr: number;
}

export type TransferFsmState =
  | { readonly status: 'idle' }
  | { readonly status: 'draft'; readonly tx: TransferDraft }
  | { readonly status: 'pending-approval'; readonly tx: TransferDraft }
  | {
      readonly status: 'approved';
      readonly tx: TransferDraft;
      readonly checkerId: string;
    }
  | {
      readonly status: 'rejected';
      readonly tx: TransferDraft;
      readonly reason: string;
    };

export interface TransferWorkflowState {
  readonly machine: TransferFsmState;
  readonly lastError: string | null;
}

const initialState: TransferWorkflowState = {
  machine: { status: 'idle' },
  lastError: null,
};

export const TransferWorkflowStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ machine }) => ({
    status: computed(() => machine().status),
    isActionable: computed(() => machine().status === 'pending-approval'),
    activeAmountIdr: computed(() => {
      const m = machine();
      return m.status === 'idle' ? 0 : m.tx.amountIdr;
    }),
  })),
  withMethods((store) => ({
    createDraft(tx: TransferDraft): void {
      if (!Number.isInteger(tx.amountIdr) || tx.amountIdr <= 0) {
        patchState(store, {
          lastError: 'Nominal Rupiah harus bilangan bulat positif (BR-02).',
        });
        return;
      }
      patchState(store, {
        machine: { status: 'draft', tx },
        lastError: null,
      });
    },

    submitForApproval(): void {
      const current = store.machine();
      if (current.status !== 'draft') {
        patchState(store, {
          lastError: 'Pengajuan hanya sah dari status draft.',
        });
        return;
      }
      patchState(store, {
        machine: { status: 'pending-approval', tx: current.tx },
        lastError: null,
      });
    },

    approveByChecker: rxMethod<string>(
      pipe(
        switchMap((checkerId) => {
          const current = store.machine();
          if (current.status !== 'pending-approval') {
            return of({
              ok: false as const,
              error: 'Transaksi belum berada pada status pending-approval.',
            });
          }
          if (current.tx.makerId === checkerId) {
            return of({
              ok: false as const,
              error:
                'BR-01: Maker tidak boleh menyetujui transaksi buatannya sendiri.',
            });
          }
          return of({
            ok: true as const,
            tx: current.tx,
            checkerId,
          });
        }),
        tap((result) => {
          if (!result.ok) {
            patchState(store, { lastError: result.error });
            return;
          }
          patchState(store, {
            machine: {
              status: 'approved',
              tx: result.tx,
              checkerId: result.checkerId,
            },
            lastError: null,
          });
        })
      )
    ),

    rejectByChecker(reason: string): void {
      const current = store.machine();
      if (current.status !== 'pending-approval') {
        patchState(store, {
          lastError: 'Penolakan hanya sah dari status pending-approval.',
        });
        return;
      }
      patchState(store, {
        machine: { status: 'rejected', tx: current.tx, reason },
        lastError: null,
      });
    },
  }))
);
