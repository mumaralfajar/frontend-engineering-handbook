// File: src/routes/live-scheduler-page.tsx
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type KeyboardEvent, useEffect, useReducer, useRef, useState } from 'react';
import { fetchTenantBookings, postCheckinBooking } from '../api/capstone-api.ts';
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
import { cn } from '../lib/cn.ts';
import { useUiPrefsStore } from '../stores/ui-prefs-store.ts';

const CALENDAR_SLOTS = ['09:00', '10:00', '11:00', '13:00'] as const;

export type CheckinActionFn = (payload: {
  bookingId: string;
  idempotencyKey: string;
}) => Promise<{ ok: true; bookingId: string } | { ok: false; problem: ProblemDetails }>;

type SlotDialogState =
  | { status: 'idle' }
  | { status: 'confirming'; slotId: string }
  | { status: 'confirmed'; slotId: string };

type SlotDialogEvent =
  | { type: 'OPEN'; slotId: string }
  | { type: 'CONFIRM' }
  | { type: 'CLOSE' }
  | { type: 'RESET' };

function slotDialogReducer(state: SlotDialogState, event: SlotDialogEvent): SlotDialogState {
  switch (event.type) {
    case 'OPEN':
      return { status: 'confirming', slotId: event.slotId };
    case 'CONFIRM':
      return state.status === 'confirming'
        ? { status: 'confirmed', slotId: state.slotId }
        : state;
    case 'CLOSE':
      return state.status === 'confirming' ? { status: 'idle' } : state;
    case 'RESET':
      return { status: 'idle' };
  }
}

export function LiveSchedulerPage({
  createEventSource,
  onCheckinAction,
}: {
  createEventSource?: CapstoneSseFactory;
  onCheckinAction?: CheckinActionFn;
}) {
  const queryClient = useQueryClient();
  const { tenantSlug, tenant, role } = useTenantState();
  const selectedSlotId = useUiPrefsStore((s) => s.selectedSlotId);
  const setSelectedSlotId = useUiPrefsStore((s) => s.setSelectedSlotId);

  const [dialogState, dispatchDialog] = useReducer(slotDialogReducer, { status: 'idle' });
  const [liveAnnouncement, setLiveAnnouncement] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<ProblemDetails | null>(null);
  const slotRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setLiveAnnouncement(null);
    setConflictBanner(null);
    dispatchDialog({ type: 'RESET' });
  }, [tenantSlug]);

  const sseStatus = useCapstoneSse({
    tenantSlug,
    ...(createEventSource ? { createEventSource } : {}),
  });

  const bookingsKey = capstoneKeys.bookings(tenantSlug);
  const bookingsQuery = useQuery({
    queryKey: bookingsKey,
    queryFn: ({ signal }) => fetchTenantBookings(tenantSlug, signal),
    initialData: () => INITIAL_BOOKINGS.filter((item) => item.tenantSlug === tenantSlug),
    staleTime: Infinity,
  });

  const checkinMutation = useMutation({
    mutationFn: async ({
      bookingId,
      idempotencyKey,
    }: {
      bookingId: string;
      idempotencyKey: string;
    }) => {
      const res = onCheckinAction
        ? await onCheckinAction({ bookingId, idempotencyKey })
        : await postCheckinBooking({ tenantSlug, bookingId, idempotencyKey });
      if (!res.ok) {
        throw res.problem;
      }
      return res;
    },
    onMutate: async ({ bookingId }) => {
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
    onError: (err, _vars, ctx) => {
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
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = (index + 1) % CALENDAR_SLOTS.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = (index - 1 + CALENDAR_SLOTS.length) % CALENDAR_SLOTS.length;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = CALENDAR_SLOTS.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const target = CALENDAR_SLOTS[next];
    if (target) {
      setSelectedSlotId(target);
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
            const hasExactMatch = (CALENDAR_SLOTS as readonly string[]).includes(selectedSlotId);
            const tabStop = active || (!hasExactMatch && index === 0);
            return (
              <button
                key={slot}
                ref={(el) => {
                  slotRefs.current[index] = el;
                }}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={tabStop ? 0 : -1}
                className={cn(
                  'rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary',
                  active
                    ? 'bg-brand-primary text-white'
                    : 'secondary border border-slate-300 bg-white text-slate-900',
                )}
                onClick={() => setSelectedSlotId(slot)}
                onKeyDown={(e) => handleSlotKeyDown(e, index)}
              >
                Slot {slot}
              </button>
            );
          })}
        </div>

        <Dialog.Root
          open={dialogState.status === 'confirming'}
          onOpenChange={(open) =>
            dispatchDialog(open ? { type: 'OPEN', slotId: selectedSlotId } : { type: 'CLOSE' })
          }
        >
          <Dialog.Trigger asChild>
            <button type="button">Buka konfirmasi slot {selectedSlotId}</button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-slate-950/50" />
            <Dialog.Content className="fixed top-1/2 left-1/2 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-slate-300 bg-white p-5 shadow-xl focus:outline-none">
              <Dialog.Title className="text-lg font-semibold text-slate-900">
                Konfirmasi slot {selectedSlotId}
              </Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-slate-700">
                Slot dipilih untuk {tenant.name} ({tenant.timeZone}).
              </Dialog.Description>
              <div className="mt-4 flex justify-end gap-2">
                <Dialog.Close asChild>
                  <button type="button" className="secondary">
                    Tutup
                  </button>
                </Dialog.Close>
                <button
                  type="button"
                  onClick={() => {
                    dispatchDialog({ type: 'CONFIRM' });
                    setLiveAnnouncement(`Slot ${selectedSlotId} dikunci untuk ${tenant.name}.`);
                  }}
                >
                  Kunci slot
                </button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <p
          role="status"
          className={cn(
            'mt-3',
            liveAnnouncement ? 'success-banner' : 'sr-only',
          )}
        >
          {liveAnnouncement ?? ''}
        </p>
      </section>

      <section className="panel" aria-labelledby="live-query-heading">
        <h3 id="live-query-heading">Antrean tersinkron (TanStack Query + SSE)</h3>

        {conflictBanner ? (
          <div role="alert" className="error-banner mb-3">
            <strong>
              {conflictBanner.status} {conflictBanner.title}
            </strong>
            <p>{conflictBanner.detail}</p>
            {conflictBanner.alternativeSlots && conflictBanner.alternativeSlots.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-2">
                <span>Pilih slot alternatif:</span>
                {conflictBanner.alternativeSlots.map((alt) => (
                  <button
                    key={alt}
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setSelectedSlotId(alt);
                      setLiveAnnouncement(`Slot alternatif ${alt} dipilih.`);
                      setConflictBanner(null);
                    }}
                  >
                    {alt}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <ul>
          {bookingsQuery.data.map((item) => (
            <li key={item.id} className="mb-2">
              <strong>{item.id}</strong> — {item.customerName} (
              {formatCustomerPhone(item.customerPhone, role)}) ·{' '}
              {formatOutletTime(item.startIsoUtc, tenant.timeZone)} ·{' '}
              {formatRupiah(item.totalRupiah)} ·{' '}
              <span data-testid={`m2-status-${item.id}`}>{item.status}</span>{' '}
              <button
                type="button"
                className="secondary"
                disabled={item.status !== 'MENUNGGU' || checkinMutation.isPending}
                onClick={() =>
                  checkinMutation.mutate({
                    bookingId: item.id,
                    idempotencyKey: crypto.randomUUID(),
                  })
                }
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
