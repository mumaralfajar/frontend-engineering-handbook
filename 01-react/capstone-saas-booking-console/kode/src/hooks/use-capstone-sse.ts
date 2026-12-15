// File: src/hooks/use-capstone-sse.ts
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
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
  return { onopen: null, onmessage: null, onerror: null, close: () => {} };
}

export function useCapstoneSse({
  tenantSlug,
  throttleMs = 200,
  createEventSource = defaultSseFactory,
}: {
  tenantSlug: TenantSlug;
  throttleMs?: number;
  createEventSource?: CapstoneSseFactory;
}): 'connected' | 'reconnecting' | 'paused' {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<'connected' | 'reconnecting' | 'paused'>('reconnecting');

  useEffect(() => {
    let source: CapstoneSseSource | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let buffer: BookingItem[] = [];
    let disposed = false;

    function flush() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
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
      source?.close();
      source = createEventSource(
        `https://api.antrerapi.test/v1/tenants/${tenantSlug}/queue/stream`,
      );
      source.onopen = () => {
        if (!disposed) {
          setStatus('connected');
        }
      };
      source.onmessage = (event) => {
        try {
          const item = JSON.parse(event.data) as BookingItem;
          if (item.tenantSlug === tenantSlug) {
            buffer.push(item);
            if (timer === null) {
              timer = setTimeout(flush, throttleMs);
            }
          }
        } catch {
          // Abaikan event malformed.
        }
      };
      source.onerror = () => {
        if (!disposed) {
          setStatus('reconnecting');
        }
      };
    }

    function handleVisibilityChange() {
      if (disposed) {
        return;
      }
      if (document.visibilityState === 'hidden') {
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
      if (timer !== null) {
        clearTimeout(timer);
      }
      source?.close();
    };
  }, [tenantSlug, throttleMs, createEventSource, queryClient]);

  return status;
}
