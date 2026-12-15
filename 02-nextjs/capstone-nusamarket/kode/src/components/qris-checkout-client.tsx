// File: src/components/qris-checkout-client.tsx
'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import {
  createQrisCheckoutAction,
  type QrisCheckoutActionState,
} from '../app/actions/checkout-actions';

export type CheckoutFsm =
  | { readonly step: 'cart' }
  | { readonly step: 'qris_pending'; readonly invoiceId: string; readonly totalIdr: number }
  | { readonly step: 'paid'; readonly invoiceId: string; readonly totalIdr: number };

interface LocalCheckoutStore {
  readonly fsm: CheckoutFsm;
  readonly toPending: (invoiceId: string, totalIdr: number) => void;
  readonly toPaid: () => void;
}

function createLocalCheckoutStore() {
  return createStore<LocalCheckoutStore>((set) => ({
    fsm: { step: 'cart' },
    toPending: (invoiceId, totalIdr) =>
      set({ fsm: { step: 'qris_pending', invoiceId, totalIdr } }),
    toPaid: () =>
      set((s) =>
        s.fsm.step === 'qris_pending'
          ? { fsm: { step: 'paid', invoiceId: s.fsm.invoiceId, totalIdr: s.fsm.totalIdr } }
          : s,
      ),
  }));
}

const INITIAL_ACTION_STATE: QrisCheckoutActionState = {
  status: 'idle',
  message: '',
};

export function QrisCheckoutClient() {
  const storeRef = useRef<ReturnType<typeof createLocalCheckoutStore> | null>(null);
  if (!storeRef.current) {
    storeRef.current = createLocalCheckoutStore();
  }
  const fsm = useStore(storeRef.current, (s) => s.fsm);
  const toPending = useStore(storeRef.current, (s) => s.toPending);
  const toPaid = useStore(storeRef.current, (s) => s.toPaid);

  const [idempotencyKey] = useState('nusa-idem-2026-001');
  const [actionState, formAction, isPending] = useActionState(
    createQrisCheckoutAction,
    INITIAL_ACTION_STATE,
  );

  useEffect(() => {
    if (
      actionState.status === 'success' &&
      actionState.invoiceId &&
      actionState.totalIdr !== undefined &&
      fsm.step === 'cart'
    ) {
      toPending(actionState.invoiceId, actionState.totalIdr);
    }
  }, [actionState, fsm.step, toPending]);

  useEffect(() => {
    if (fsm.step !== 'qris_pending') return;
    const source = new EventSource(`/api/orders/${encodeURIComponent(fsm.invoiceId)}/stream`);
    source.addEventListener('qris-status', (ev) => {
      const parsed = JSON.parse((ev as MessageEvent<string>).data) as { status: string };
      if (parsed.status === 'PAID') {
        toPaid();
        source.close();
      }
    });
    return () => source.close();
  }, [fsm, toPaid]);

  return (
    <section data-testid="qris-checkout">
      <p data-testid="checkout-step">Status Checkout: {fsm.step}</p>
      <form action={formAction}>
        <input type="hidden" name="productId" value="NM-101" />
        <input type="hidden" name="quantity" value="2" />
        <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
        <button type="submit" disabled={isPending}>
          {isPending ? 'Membuat QRIS...' : 'Bayar dengan QRIS'}
        </button>
      </form>
      {actionState.message && <p>{actionState.message}</p>}
    </section>
  );
}
