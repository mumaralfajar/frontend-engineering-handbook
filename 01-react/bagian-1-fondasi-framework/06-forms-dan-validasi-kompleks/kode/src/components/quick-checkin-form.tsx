// File: src/components/quick-checkin-form.tsx
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  alternativeSlots?: readonly string[];
}

export interface CheckinActionState {
  status: 'idle' | 'success' | 'conflict' | 'error';
  message: string;
  idempotencyKey?: string;
  problem?: ProblemDetails;
}

export interface CheckinPayload {
  bookingCode: string;
  slotTime: string;
  idempotencyKey: string;
}

export type SubmitCheckinFn = (payload: CheckinPayload) => Promise<
  | { ok: true; bookingCode: string; slotTime: string }
  | { ok: false; problem: ProblemDetails }
>;

export async function defaultSubmitCheckin(payload: CheckinPayload): Promise<
  | { ok: true; bookingCode: string; slotTime: string }
  | { ok: false; problem: ProblemDetails }
> {
  if (payload.slotTime === '10:00') {
    return {
      ok: false,
      problem: {
        type: 'https://antrerapi.test/errors/slot-conflict',
        title: 'Slot sudah terisi',
        status: 409,
        detail: `Slot ${payload.slotTime} untuk ${payload.bookingCode} baru saja diklaim resepsionis lain.`,
        alternativeSlots: ['10:30', '11:00'],
      },
    };
  }
  return { ok: true, bookingCode: payload.bookingCode, slotTime: payload.slotTime };
}

function SubmitCheckinButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Memproses check-in...' : 'Konfirmasi check-in'}
    </button>
  );
}

interface QuickCheckinFormProps {
  onSubmitCheckin?: SubmitCheckinFn;
}

const INITIAL_STATE: CheckinActionState = {
  status: 'idle',
  message: '',
};

export function QuickCheckinForm({
  onSubmitCheckin = defaultSubmitCheckin,
}: QuickCheckinFormProps) {
  const [slotTime, setSlotTime] = useState('10:00');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const [state, formAction] = useActionState<CheckinActionState, FormData>(
    async (_prevState, formData) => {
      const bookingCode = String(formData.get('bookingCode') ?? '').trim();
      const chosenSlot = String(formData.get('slotTime') ?? '').trim();
      const requestKey = String(formData.get('idempotencyKey') ?? '');

      if (bookingCode.length < 3) {
        return {
          status: 'error',
          message: 'Kode booking minimal 3 karakter.',
          idempotencyKey: requestKey,
        };
      }

      const result = await onSubmitCheckin({
        bookingCode,
        slotTime: chosenSlot,
        idempotencyKey: requestKey,
      });

      if (!result.ok) {
        setIdempotencyKey(crypto.randomUUID());
        return {
          status: 'conflict',
          message: result.problem.detail,
          idempotencyKey: requestKey,
          problem: result.problem,
        };
      }

      setIdempotencyKey(crypto.randomUUID());
      return {
        status: 'success',
        message: `Check-in ${result.bookingCode} berhasil pada slot ${result.slotTime}.`,
        idempotencyKey: requestKey,
      };
    },
    INITIAL_STATE,
  );

  return (
    <section className="panel" aria-labelledby="quick-checkin-title">
      <h2 id="quick-checkin-title">Check-in cepat (React 19 Form Actions)</h2>
      <p>
        Menggunakan <code>useActionState</code>, <code>useFormStatus</code>, dan{' '}
        <code>Idempotency-Key</code> per pengiriman (<code>BR-04</code>).
      </p>

      <form action={formAction} className="field-grid" noValidate>
        <input type="hidden" name="idempotencyKey" value={idempotencyKey} />

        <div className="field-row">
          <label htmlFor="checkin-booking-code">Kode booking</label>
          <input
            id="checkin-booking-code"
            name="bookingCode"
            defaultValue="AR-2026-041"
            required
          />
        </div>

        <div className="field-row">
          <label htmlFor="checkin-slot-time">Slot kedatangan (WIB)</label>
          <select
            id="checkin-slot-time"
            name="slotTime"
            value={slotTime}
            onChange={(event) => setSlotTime(event.target.value)}
          >
            <option value="10:00">10:00 (simulasi bentrok 409)</option>
            <option value="10:30">10:30 (tersedia)</option>
            <option value="11:00">11:00 (tersedia)</option>
          </select>
        </div>

        <div className="field-inline">
          <SubmitCheckinButton />
          <small>
            Kunci idempotensi aktif: <code>{idempotencyKey.slice(0, 8)}</code>
          </small>
        </div>
      </form>

      {state.status === 'conflict' && state.problem ? (
        <div className="conflict-banner" role="alert" style={{ marginTop: '1rem' }}>
          <strong>
            {state.problem.status} {state.problem.title}
          </strong>
          <p>{state.problem.detail}</p>
          {state.problem.alternativeSlots && state.problem.alternativeSlots.length > 0 ? (
            <div className="field-inline">
              <span>Pilih slot alternatif:</span>
              {state.problem.alternativeSlots.map((alt) => (
                <button
                  key={alt}
                  type="button"
                  className="secondary"
                  onClick={() => setSlotTime(alt)}
                >
                  Pakai slot {alt}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {state.status === 'error' ? (
        <div className="error-summary" role="alert" style={{ marginTop: '1rem' }}>
          {state.message}
        </div>
      ) : null}

      {state.status === 'success' ? (
        <div className="success-banner" role="status" style={{ marginTop: '1rem' }}>
          {state.message} (key: <code>{state.idempotencyKey?.slice(0, 8)}</code>)
        </div>
      ) : null}
    </section>
  );
}
