// File: src/reschedule-action-form.tsx
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

export interface ReschedulePayload {
  bookingId: string;
  targetSlot: string;
  idempotencyKey: string;
}

export type RescheduleSubmitter = (payload: ReschedulePayload) => Promise<
  | { ok: true; targetSlot: string }
  | { ok: false; status: number; detail: string; alternativeSlots: readonly string[] }
>;

interface ActionState {
  status: 'idle' | 'success' | 'conflict';
  message: string;
  alternativeSlots?: readonly string[];
}

function SubmitRescheduleButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Menyimpan jadwal...' : 'Pindahkan jadwal'}
    </button>
  );
}

export function RescheduleActionForm({ submitter }: { submitter: RescheduleSubmitter }) {
  const [targetSlot, setTargetSlot] = useState('13:00');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const [state, formAction] = useActionState<ActionState, FormData>(
    async (_prev, formData) => {
      const slot = String(formData.get('targetSlot') ?? '');
      const key = String(formData.get('idempotencyKey') ?? '');
      const res = await submitter({
        bookingId: 'BK-101',
        targetSlot: slot,
        idempotencyKey: key,
      });

      setIdempotencyKey(crypto.randomUUID());
      if (!res.ok) {
        return {
          status: 'conflict',
          message: `${res.status}: ${res.detail}`,
          alternativeSlots: res.alternativeSlots,
        };
      }
      return {
        status: 'success',
        message: `Jadwal dipindahkan ke ${res.targetSlot}.`,
      };
    },
    { status: 'idle', message: '' },
  );

  return (
    <form action={formAction}>
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <label htmlFor="reschedule-slot">Slot baru</label>
      <select
        id="reschedule-slot"
        name="targetSlot"
        value={targetSlot}
        onChange={(e) => setTargetSlot(e.target.value)}
      >
        <option value="13:00">13:00</option>
        <option value="14:00">14:00</option>
      </select>
      <SubmitRescheduleButton />

      {state.status === 'conflict' ? (
        <div role="alert">
          <p>{state.message}</p>
          {state.alternativeSlots?.map((alt) => (
            <button key={alt} type="button" onClick={() => setTargetSlot(alt)}>
              Pilih {alt}
            </button>
          ))}
        </div>
      ) : null}

      {state.status === 'success' ? <p role="status">{state.message}</p> : null}
    </form>
  );
}
