// File: src/hooks/use-queue-sse.ts
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  computeBackoffMs,
  createBatchFlusher,
  mergeQueueTickets,
  type QueueEvent,
  type QueueTicket,
  type TenantSlug,
} from '../domain/realtime-queue.ts';

export type ConnectionState = 'connected' | 'reconnecting' | 'paused';

export interface EventSourceLike {
  onopen: (() => void) | null;
  onmessage: ((event: { data: string }) => void) | null;
  onerror: (() => void) | null;
  close: () => void;
}

export type EventSourceFactory = (url: string) => EventSourceLike;

export function queueQueryKey(tenantSlug: TenantSlug) {
  return ['antrerapi', 'tenant', tenantSlug, 'live-queue'] as const;
}

function defaultEventSourceFactory(url: string): EventSourceLike {
  if (typeof EventSource === 'undefined') {
    return {
      onopen: null,
      onmessage: null,
      onerror: null,
      close: () => {},
    };
  }
  const es = new EventSource(url);
  return {
    set onopen(fn: (() => void) | null) {
      es.onopen = fn ? () => fn() : null;
    },
    get onopen() {
      return null;
    },
    set onmessage(fn: ((event: { data: string }) => void) | null) {
      es.onmessage = fn ? (ev) => fn({ data: String(ev.data) }) : null;
    },
    get onmessage() {
      return null;
    },
    set onerror(fn: (() => void) | null) {
      es.onerror = fn ? () => fn() : null;
    },
    get onerror() {
      return null;
    },
    close: () => es.close(),
  };
}

export function useQueueSse({
  tenantSlug,
  flushIntervalMs = 200,
  baseBackoffMs = 500,
  jitterFactor = 0,
  createEventSource = defaultEventSourceFactory,
}: {
  tenantSlug: TenantSlug;
  flushIntervalMs?: number;
  baseBackoffMs?: number;
  jitterFactor?: number;
  createEventSource?: EventSourceFactory;
}): ConnectionState {
  const queryClient = useQueryClient();
  const [connectionState, setConnectionState] = useState<ConnectionState>('reconnecting');

  useEffect(() => {
    let activeSource: EventSourceLike | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let disposed = false;

    const flusher = createBatchFlusher<QueueEvent>(flushIntervalMs, (batch) => {
      queryClient.setQueryData<readonly QueueTicket[]>(queueQueryKey(tenantSlug), (prev = []) =>
        mergeQueueTickets(prev, batch),
      );
    });

    function clearReconnectTimer() {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    }

    function connect() {
      if (disposed || document.visibilityState === 'hidden') {
        setConnectionState('paused');
        return;
      }
      clearReconnectTimer();
      activeSource?.close();

      const source = createEventSource(
        `https://api.antrerapi.test/v1/tenants/${tenantSlug}/queue/stream`,
      );
      activeSource = source;

      source.onopen = () => {
        if (!disposed) {
          attempt = 0;
          setConnectionState('connected');
        }
      };

      source.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as QueueEvent;
          if (parsed.ticket.tenantSlug === tenantSlug) {
            flusher.push(parsed);
          }
        } catch {
          // Abaikan payload malformed dari stream.
        }
      };

      source.onerror = () => {
        if (disposed) {
          return;
        }
        source.close();
        setConnectionState('reconnecting');
        const delayMs = computeBackoffMs(attempt, baseBackoffMs, 15000, jitterFactor);
        attempt += 1;
        reconnectTimer = setTimeout(connect, delayMs);
      };
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        clearReconnectTimer();
        flusher.dispose();
        activeSource?.close();
        activeSource = null;
        setConnectionState('paused');
      } else {
        connect();
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    connect();

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearReconnectTimer();
      flusher.dispose();
      activeSource?.close();
    };
  }, [tenantSlug, flushIntervalMs, baseBackoffMs, jitterFactor, createEventSource, queryClient]);

  return connectionState;
}
