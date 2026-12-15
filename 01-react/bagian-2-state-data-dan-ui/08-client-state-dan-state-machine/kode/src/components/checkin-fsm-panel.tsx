// File: src/components/checkin-fsm-panel.tsx
import { useReducer } from 'react';
import {
  checkinFsmReducer,
  formatRupiah,
  INITIAL_CHECKIN_STATE,
} from '../domain/checkin-fsm.ts';

export type CheckinSubmitResult =
  | { ok: true; receiptId: string }
  | { ok: false; status: 409; detail: string; alternativeSlots: readonly string[] }
  | { ok: false; status: 500; errorMessage: string };

export type CheckinSubmitter = (payload: {
  bookingCode: string;
  idempotencyKey: string;
}) => Promise<CheckinSubmitResult>;

async function defaultSubmitter(payload: {
  bookingCode: string;
  idempotencyKey: string;
}): Promise<CheckinSubmitResult> {
  return { ok: true, receiptId: `RCPT-${payload.bookingCode}` };
}

export function CheckinFsmPanel({
  submitter = defaultSubmitter,
}: {
  submitter?: CheckinSubmitter;
}) {
  const [state, dispatch] = useReducer(checkinFsmReducer, INITIAL_CHECKIN_STATE);

  async function handleConfirmSubmit() {
    if (state.status !== 'confirming') {
      return;
    }
    const { bookingCode, idempotencyKey } = state;
    dispatch({ type: 'SUBMIT' });

    try {
      const res = await submitter({ bookingCode, idempotencyKey });
      if (res.ok) {
        dispatch({ type: 'SUBMIT_SUCCESS', receiptId: res.receiptId });
        return;
      }
      if (res.status === 409) {
        dispatch({
          type: 'SUBMIT_CONFLICT',
          detail: res.detail,
          alternativeSlots: res.alternativeSlots,
        });
        return;
      }
      dispatch({ type: 'SUBMIT_FAIL', errorMessage: res.errorMessage });
    } catch (err) {
      dispatch({
        type: 'SUBMIT_FAIL',
        errorMessage: err instanceof Error ? err.message : 'Gagal menghubungi server.',
      });
    }
  }

  return (
    <section className="panel" aria-labelledby="fsm-heading">
      <h2 id="fsm-heading">Alur check-in berbasis Finite State Machine</h2>
      <p>
        Status saat ini: <strong data-testid="fsm-status">{state.status}</strong>
      </p>

      {state.status === 'idle' ? (
        <button
          type="button"
          onClick={() =>
            dispatch({
              type: 'OPEN_CONFIRM',
              bookingCode: 'AR-101',
              dpRupiah: 50000,
              idempotencyKey: crypto.randomUUID(),
            })
          }
        >
          Mulai konfirmasi check-in AR-101
        </button>
      ) : null}

      {state.status === 'confirming' || state.status === 'submitting' ? (
        <div className="toolbar">
          <span>
            Booking {state.bookingCode} · DP {formatRupiah(state.dpRupiah)} · key{' '}
            <code>{state.idempotencyKey.slice(0, 8)}</code>
          </span>
          <button
            type="button"
            disabled={state.status === 'submitting'}
            onClick={() => void handleConfirmSubmit()}
          >
            {state.status === 'submitting' ? 'Memproses...' : 'Kirim konfirmasi'}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={state.status === 'submitting'}
            onClick={() => dispatch({ type: 'RESET' })}
          >
            Batal
          </button>
        </div>
      ) : null}

      {state.status === 'conflict' ? (
        <div className="banner-warn" role="alert">
          <p>{state.detail}</p>
          <button
            type="button"
            onClick={() =>
              dispatch({ type: 'RETRY_CONFIRM', idempotencyKey: crypto.randomUUID() })
            }
          >
            Coba slot alternatif ({state.alternativeSlots.join(', ')})
          </button>
        </div>
      ) : null}

      {state.status === 'failed' ? (
        <div className="banner-warn" role="alert">
          <p>{state.errorMessage}</p>
          <button
            type="button"
            onClick={() =>
              dispatch({ type: 'RETRY_CONFIRM', idempotencyKey: crypto.randomUUID() })
            }
          >
            Ulangi konfirmasi
          </button>
        </div>
      ) : null}

      {state.status === 'confirmed' ? (
        <div className="banner-ok" role="status">
          Check-in {state.bookingCode} selesai · Resi <code>{state.receiptId}</code>
        </div>
      ) : null}
    </section>
  );
}
