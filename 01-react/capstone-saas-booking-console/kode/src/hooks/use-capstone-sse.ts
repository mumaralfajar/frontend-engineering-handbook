// File: src/hooks/use-capstone-sse.ts
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { capstoneKeys } from '../api/capstone-query-keys.ts';
import type { BookingItem, TenantSlug } from '../domain/antrerapi-data.ts';

export interface CapstoneSseSource {
  onopen: (() => void) | null;
  onmessage: ((event: { data: string }) => void) | null;
  onerror: (() => void) | null;
  close: () => void;
}

export type CapstoneSseFactory = (url: string) => CapstoneSseSource;

function defaultSseFactory(): CapstoneSseSource {
  const source: CapstoneSseSource = {
    onopen: null,
    onmessage: null,
    onerror: null,
    close: () => {},
  };
  queueMicrotask(() => {
    source.onopen?.();
  });
  return source;
}

export function useCapstoneSse({
  tenantSlug,
  throttleMs = 200,
  baseBackoffMs = 500,
  createEventSource = defaultSseFactory,
}: {
  tenantSlug: TenantSlug;
  throttleMs?: number;
  baseBackoffMs?: number;
  createEventSource?: CapstoneSseFactory;
}): 'connected' | 'reconnecting' | 'paused' {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<'connected' | 'reconnecting' | 'paused'>('reconnecting');
  const createEventSourceRef = useRef(createEventSource);
  createEventSourceRef.current = createEventSource;

  useEffect(() => {
    let source: CapstoneSseSource | null = null;
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let buffer: BookingItem[] = [];
    let attempt = 0;
    let disposed = false;

    function clearFlushTimer() {
      if (flushTimer !== null) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
    }

    function clearReconnectTimer() {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    }

    function flush() {
      clearFlushTimer();
      if (buffer.length === 0) {
        return;
      }
      const batch = buffer;
      buffer = [];
      queryClient.setQueryData<readonly BookingItem[]>(
        capstoneKeys.bookings(tenantSlug),
        (prev = []) => {
          const map = new Map(prev.map((item) => [item.id, item]));
          for (const next of batch) {
            if (next.tenantSlug === tenantSlug) {
              map.set(next.id, next);
            }
          }
          return Array.from(map.values());
        },
      );
    }

    function connect() {
      if (disposed || document.visibilityState === 'hidden') {
        setStatus('paused');
        return;
      }
      clearReconnectTimer();
      source?.close();
      const current = createEventSourceRef.current(
        `https://api.antrerapi.test/v1/tenants/${tenantSlug}/queue/stream`,
      );
      source = current;

      current.onopen = () => {
        if (!disposed) {
          attempt = 0;
          setStatus('connected');
        }
      };

      current.onmessage = (event) => {
        try {
          const item = JSON.parse(event.data) as BookingItem;
          if (item.tenantSlug === tenantSlug) {
            buffer.push(item);
            if (flushTimer === null) {
              flushTimer = setTimeout(flush, throttleMs);
            }
          }
        } catch {
          // Abaikan event malformed.
        }
      };

      current.onerror = () => {
        if (disposed) {
          return;
        }
        current.close();
        setStatus('reconnecting');
        const delayMs = Math.min(15000, Math.round(baseBackoffMs * 2 ** attempt));
        attempt += 1;
        reconnectTimer = setTimeout(connect, delayMs);
      };
    }

    function handleVisibilityChange() {
      if (disposed) {
        return;
      }
      if (document.visibilityState === 'hidden') {
        clearReconnectTimer();
        clearFlushTimer();
        buffer = [];
        source?.close();
        source = null;
        setStatus('paused');
      } else {
        connect();
      }
    }

    connect();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearReconnectTimer();
      clearFlushTimer();
      buffer = [];
      source?.close();
    };
  }, [tenantSlug, throttleMs, baseBackoffMs, queryClient]);

  return status;
}
