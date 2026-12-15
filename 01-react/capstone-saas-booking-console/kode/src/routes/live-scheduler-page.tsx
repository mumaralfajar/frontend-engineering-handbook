// File: src/routes/live-scheduler-page.tsx
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type KeyboardEvent, useRef, useState } from 'react';
import { capstoneKeys } from '../api/capstone-query-keys.ts';
import { useTenantState } from '../context/tenant-context.tsx';
import {
  formatCustomerPhone,
  formatOutletTime,
  formatRupiah,
  INITIAL_BOOKINGS,
  type BookingItem,
  type ProblemDetails,
} from '../domain/antrerapi-data.ts';
import { type CapstoneSseFactory, useCapstoneSse } from '../hooks/use-capstone-sse.ts';
import { useUiPrefsStore } from '../stores/ui-prefs-store.ts';

const CALENDAR_SLOTS = ['09:00', '10:00', '11:00', '13:00'] as const;

export type CheckinActionFn = (bookingId: string) => Promise<
  | { ok: true; bookingId: string }
  | { ok: false; problem: ProblemDetails }
>;

async function defaultCheckinAction(bookingId: string): Promise<
  | { ok: true; bookingId: string }
  | { ok: false; problem: ProblemDetails }
> {
  if (bookingId === 'AR-102') {
    return {
      ok: false,
      problem: {
        type: 'https://antrerapi.test/errors/slot-conflict',
        title: 'Slot sudah terisi',
        status: 409,
        detail: 'Check-in AR-102 ditolak server (409 Conflict).',
      },
    };
  }
  return { ok: true, bookingId };
}

export function LiveSchedulerPage({
  createEventSource,
  onCheckinAction = defaultCheckinAction,
}: {
  createEventSource?: CapstoneSseFactory;
  onCheckinAction?: CheckinActionFn;
}) {
  const queryClient = useQueryClient();
  const { tenantSlug, tenant, role } = useTenantState();
  const selectedSlotId = useUiPrefsStore((s) => s.selectedSlotId);
  const setSelectedSlotId = useUiPrefsStore((s) => s.setSelectedSlotId);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<ProblemDetails | null>(null);
  const slotRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const sseStatus = useCapstoneSse({
    tenantSlug,
    ...(createEventSource ? { createEventSource } : {}),
  });

  const bookingsKey = capstoneKeys.bookings(tenantSlug);
  const bookingsQuery = useQuery({
    queryKey: bookingsKey,
    queryFn: async () =>
      INITIAL_BOOKINGS.filter((item) => item.tenantSlug === tenantSlug),
    initialData: () =>
      INITIAL_BOOKINGS.filter((item) => item.tenantSlug === tenantSlug),
  });

  const checkinMutation = useMutation({
    mutationFn: async (bookingId: string) => {
      const res = await onCheckinAction(bookingId);
      if (!res.ok) {
        throw res.problem;
      }
      return res;
    },
    onMutate: async (bookingId) => {
      setConflictBanner(null);
      const targetTenant = tenantSlug;
      const targetKey = bookingsKey;
      await queryClient.cancelQueries({ queryKey: targetKey });
      const previous = queryClient.getQueryData<readonly BookingItem[]>(targetKey);

      if (previous) {
        queryClient.setQueryData<readonly BookingItem[]>(
          targetKey,
          previous.map((item) =>
            item.id === bookingId ? { ...item, status: 'CHECKIN' } : item,
          ),
        );
      }

      return { previous, targetKey, targetTenant };
    },
    onError: (err, _id, ctx) => {
      if (ctx?.previous && ctx.targetTenant === tenantSlug) {
        queryClient.setQueryData(ctx.targetKey, ctx.previous);
      }
      if (
        typeof err === 'object' &&
        err !== null &&
        'status' in err &&
        'title' in err &&
        'detail' in err
      ) {
        setConflictBanner(err as unknown as ProblemDetails);
      }
    },
  });

  function handleSlotKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === 'ArrowRight') {
      next = (index + 1) % CALENDAR_SLOTS.length;
    } else if (event.key === 'ArrowLeft') {
      next = (index - 1 + CALENDAR_SLOTS.length) % CALENDAR_SLOTS.length;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = CALENDAR_SLOTS.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    const slot = CALENDAR_SLOTS[next];
    if (slot) {
      setSelectedSlotId(slot);
      slotRefs.current[next]?.focus();
    }
  }

  return (
    <div className="field-grid">
      <section className="panel" aria-labelledby="live-scheduler-heading">
        <h2 id="live-scheduler-heading">Jadwal &amp; Antrean Live ({tenant.name})</h2>
        <p aria-live="polite">
          Stream SSE: <strong data-testid="capstone-sse-status">{sseStatus}</strong>
        </p>

        <div
          role="radiogroup"
          aria-label="Slot kalender AntreRapi"
          className="toolbar"
        >
          {CALENDAR_SLOTS.map((slot, index) => {
            const active = slot === selectedSlotId;
            return (
              <button
                key={slot}
                ref={(el) => {
                  slotRefs.current[index] = el;
                }}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                className={active ? '' : 'secondary'}
                onClick={() => setSelectedSlotId(slot)}
                onKeyDown={(e) => handleSlotKeyDown(e, index)}
              >
                Slot {slot}
              </button>
            );
          })}
        </div>

        <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
          <Dialog.Trigger asChild>
            <button type="button">Buka konfirmasi slot {selectedSlotId}</button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay
              style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)' }}
            />
            <Dialog.Content
              style={{
                position: 'fixed',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                background: '#fff',
                padding: '1.25rem',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
              }}
            >
              <Dialog.Title>Konfirmasi slot {selectedSlotId}</Dialog.Title>
              <Dialog.Description>
                Slot dipilih untuk {tenant.name} ({tenant.timeZone}).
              </Dialog.Description>
              <div className="toolbar" style={{ marginTop: '1rem', marginBottom: 0 }}>
                <Dialog.Close asChild>
                  <button type="button" className="secondary">
                    Tutup
                  </button>
                </Dialog.Close>
                <button
                  type="button"
                  onClick={() => {
                    setLiveAnnouncement(`Slot ${selectedSlotId} dikunci untuk ${tenant.name}.`);
                    setDialogOpen(false);
                  }}
                >
                  Kunci slot
                </button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <div aria-live="polite" style={{ marginTop: '0.75rem' }}>
          {liveAnnouncement ? (
            <p role="status" className="success-banner">
              {liveAnnouncement}
            </p>
          ) : null}
        </div>
      </section>

      <section className="panel" aria-labelledby="live-query-heading">
        <h3 id="live-query-heading">Antrean tersinkron (TanStack Query + SSE)</h3>

        {conflictBanner ? (
          <div role="alert" className="error-banner" style={{ marginBottom: '0.75rem' }}>
            <strong>
              {conflictBanner.status} {conflictBanner.title}
            </strong>
            <p>{conflictBanner.detail}</p>
          </div>
        ) : null}

        <ul>
          {bookingsQuery.data.map((item) => (
            <li key={item.id} style={{ marginBottom: '0.5rem' }}>
              <strong>{item.id}</strong> — {item.customerName} (
              {formatCustomerPhone(item.customerPhone, role)}) ·{' '}
              {formatOutletTime(item.startIsoUtc, tenant.timeZone)} ·{' '}
              {formatRupiah(item.totalRupiah)} ·{' '}
              <span data-testid={`m2-status-${item.id}`}>{item.status}</span>{' '}
              <button
                type="button"
                className="secondary"
                disabled={checkinMutation.isPending}
                onClick={() => checkinMutation.mutate(item.id)}
              >
                Check-in {item.id}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
