// File: src/domain/realtime-queue.ts
export type TenantSlug = 'salon-melati.antrerapi.test' | 'klinik-sehat.antrerapi.test';

export interface QueueTicket {
  id: string;
  tenantSlug: TenantSlug;
  customerName: string;
  status: 'MENUNGGU' | 'CHECKIN';
  updatedAtIso: string;
}

export interface QueueEvent {
  type: 'ticket_updated';
  ticket: QueueTicket;
}

export function computeBackoffMs(
  attempt: number,
  baseMs = 500,
  maxMs = 15000,
  jitterFactor = 0,
): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  const cappedBase = Math.min(maxMs, baseMs * 2 ** safeAttempt);
  return Math.min(maxMs, Math.round(cappedBase * (1 + Math.max(0, jitterFactor))));
}

export function createBatchFlusher<T>(
  flushIntervalMs: number,
  onFlush: (items: readonly T[]) => void,
) {
  let buffer: T[] = [];
  let timerId: ReturnType<typeof setTimeout> | null = null;

  function flushNow() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (buffer.length === 0) {
      return;
    }
    const batch = buffer;
    buffer = [];
    onFlush(batch);
  }

  function push(item: T) {
    buffer.push(item);
    if (timerId === null) {
      timerId = setTimeout(flushNow, flushIntervalMs);
    }
  }

  function dispose() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    buffer = [];
  }

  return { push, flushNow, dispose };
}

export function mergeQueueTickets(
  current: readonly QueueTicket[],
  events: readonly QueueEvent[],
): QueueTicket[] {
  const byId = new Map<string, QueueTicket>();
  for (const ticket of current) {
    byId.set(ticket.id, ticket);
  }
  for (const event of events) {
    byId.set(event.ticket.id, event.ticket);
  }
  return Array.from(byId.values());
}
