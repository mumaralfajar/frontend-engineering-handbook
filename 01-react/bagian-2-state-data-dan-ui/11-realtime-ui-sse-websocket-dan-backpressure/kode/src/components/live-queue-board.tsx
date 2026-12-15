// File: src/components/live-queue-board.tsx
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { startTransition, useOptimistic, useState } from 'react';
import {
  mergeQueueTickets,
  type QueueTicket,
  type TenantSlug,
} from '../domain/realtime-queue.ts';
import {
  type EventSourceFactory,
  queueQueryKey,
  useQueueSse,
} from '../hooks/use-queue-sse.ts';

export const INITIAL_TICKETS: readonly QueueTicket[] = [
  {
    id: 'Q-01',
    tenantSlug: 'salon-melati.antrerapi.test',
    customerName: 'Ayu Lestari',
    status: 'MENUNGGU',
    updatedAtIso: '2026-12-16T03:00:00.000Z',
  },
];

export function LiveQueueBoard({
  tenantSlug,
  createEventSource,
  onCheckinTicket = async (ticketId) => ({ ok: true as const, ticketId }),
  flushIntervalMs = 200,
  baseBackoffMs = 500,
}: {
  tenantSlug: TenantSlug;
  createEventSource?: EventSourceFactory;
  onCheckinTicket?: (
    ticketId: string,
  ) => Promise<{ ok: true; ticketId: string } | { ok: false; message: string }>;
  flushIntervalMs?: number;
  baseBackoffMs?: number;
}) {
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const connectionState = useQueueSse({
    tenantSlug,
    flushIntervalMs,
    baseBackoffMs,
    ...(createEventSource ? { createEventSource } : {}),
  });

  const queueQuery = useQuery({
    queryKey: queueQueryKey(tenantSlug),
    queryFn: async () =>
      INITIAL_TICKETS.filter((item) => item.tenantSlug === tenantSlug),
    initialData: () =>
      INITIAL_TICKETS.filter((item) => item.tenantSlug === tenantSlug),
    staleTime: Infinity,
  });

  const [optimisticTickets, applyOptimisticCheckin] = useOptimistic(
    queueQuery.data,
    (current, ticketId: string) =>
      current.map((item) =>
        item.id === ticketId ? { ...item, status: 'CHECKIN' as const } : item,
      ),
  );

  function handleCheckin(ticket: QueueTicket) {
    setErrorMessage(null);
    startTransition(async () => {
      applyOptimisticCheckin(ticket.id);
      try {
        const res = await onCheckinTicket(ticket.id);
        if (!res.ok) {
          setErrorMessage(res.message);
          return;
        }
        queryClient.setQueryData<readonly QueueTicket[]>(queueQueryKey(tenantSlug), (prev = []) =>
          mergeQueueTickets(prev, [
            {
              type: 'ticket_updated',
              ticket: { ...ticket, status: 'CHECKIN' },
            },
          ]),
        );
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Check-in gagal.');
      }
    });
  }

  return (
    <section className="panel" aria-labelledby="live-queue-heading">
      <h2 id="live-queue-heading">Papan antrean live ({tenantSlug})</h2>
      <p aria-live="polite">
        Status stream SSE: <strong data-testid="sse-status">{connectionState}</strong>
      </p>

      {errorMessage ? (
        <p role="alert" className="error-banner">
          {errorMessage}
        </p>
      ) : null}

      <ul>
        {optimisticTickets.map((ticket) => (
          <li key={ticket.id}>
            <strong>{ticket.id}</strong> — {ticket.customerName} ·{' '}
            <span data-testid={`ticket-status-${ticket.id}`}>{ticket.status}</span>{' '}
            {ticket.status === 'MENUNGGU' ? (
              <button type="button" onClick={() => handleCheckin(ticket)}>
                Check-in {ticket.id}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
