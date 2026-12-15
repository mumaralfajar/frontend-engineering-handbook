// File: src/dp-payment-machine.tsx
import { useReducer } from 'react';

type PaymentState =
  | { status: 'ready'; amountRupiah: number }
  | { status: 'paying'; amountRupiah: number }
  | { status: 'paid'; receiptNo: string }
  | { status: 'failed'; amountRupiah: number; message: string };

type PaymentEvent =
  | { type: 'PAY' }
  | { type: 'PAY_SUCCESS'; receiptNo: string }
  | { type: 'PAY_FAIL'; message: string };

function paymentReducer(state: PaymentState, event: PaymentEvent): PaymentState {
  switch (state.status) {
    case 'ready':
    case 'failed':
      return event.type === 'PAY'
        ? { status: 'paying', amountRupiah: state.amountRupiah }
        : state;
    case 'paying':
      if (event.type === 'PAY_SUCCESS') {
        return { status: 'paid', receiptNo: event.receiptNo };
      }
      if (event.type === 'PAY_FAIL') {
        return { status: 'failed', amountRupiah: state.amountRupiah, message: event.message };
      }
      return state;
    case 'paid':
      return state;
  }
}

function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function DpPaymentMachine({
  onPay,
}: {
  onPay: (amountRupiah: number) => Promise<{ ok: true; receiptNo: string } | { ok: false; message: string }>;
}) {
  const [state, dispatch] = useReducer(paymentReducer, {
    status: 'ready',
    amountRupiah: 75000,
  });

  async function submitPayment() {
    if (state.status !== 'ready' && state.status !== 'failed') {
      return;
    }
    const amount = state.amountRupiah;
    dispatch({ type: 'PAY' });
    try {
      const res = await onPay(amount);
      if (res.ok) {
        dispatch({ type: 'PAY_SUCCESS', receiptNo: res.receiptNo });
        return;
      }
      dispatch({ type: 'PAY_FAIL', message: res.message });
    } catch (err) {
      dispatch({
        type: 'PAY_FAIL',
        message: err instanceof Error ? err.message : 'Gagal memproses pembayaran.',
      });
    }
  }

  return (
    <div>
      {state.status === 'paid' ? (
        <p role="status">Lunas DP · Resi {state.receiptNo}</p>
      ) : (
        <>
          {state.status === 'failed' ? <p role="alert">{state.message}</p> : null}
          <button
            type="button"
            disabled={state.status === 'paying'}
            onClick={() => void submitPayment()}
          >
            {state.status === 'paying' ? 'Memproses...' : `Bayar DP ${formatRupiah(state.amountRupiah)}`}
          </button>
        </>
      )}
    </div>
  );
}
