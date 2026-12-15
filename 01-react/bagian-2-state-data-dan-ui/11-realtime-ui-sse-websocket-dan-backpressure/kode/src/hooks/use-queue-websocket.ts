// File: src/hooks/use-queue-websocket.ts
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeBackoffMs,
  createBatchFlusher,
  mergeQueueTickets,
  type QueueEvent,
  type QueueTicket,
  type TenantSlug,
} from '../domain/realtime-queue.ts';
import { type ConnectionState, queueQueryKey } from './use-queue-sse.ts';

export interface WebSocketLike {
  onopen: (() => void) | null;
  onmessage: ((event: { data: string }) => void) | null;
  onerror: (() => void) | null;
  onclose: (() => void) | null;
  send: (payload: string) => void;
  close: () => void;
}

export type WebSocketFactory = (url: string) => WebSocketLike;

function defaultWebSocketFactory(url: string): WebSocketLike {
  if (typeof WebSocket === 'undefined') {
    return {
      onopen: null,
      onmessage: null,
      onerror: null,
      onclose: null,
      send: () => {},
      close: () => {},
    };
  }
  const ws = new WebSocket(url);
  return {
    set onopen(fn: (() => void) | null) {
      ws.onopen = fn ? () => fn() : null;
    },
    get onopen() {
      return null;
    },
    set onmessage(fn: ((event: { data: string }) => void) | null) {
      ws.onmessage = fn ? (ev) => fn({ data: String(ev.data) }) : null;
    },
    get onmessage() {
      return null;
    },
    set onerror(fn: (() => void) | null) {
      ws.onerror = fn ? () => fn() : null;
    },
    get onerror() {
      return null;
    },
    set onclose(fn: (() => void) | null) {
      ws.onclose = fn ? () => fn() : null;
    },
    get onclose() {
      return null;
    },
    send: (payload) => ws.send(payload),
    close: () => ws.close(),
  };
}

export function useQueueWebSocket({
  tenantSlug,
  flushIntervalMs = 200,
  baseBackoffMs = 500,
  jitterFactor = 0,
  createWebSocket = defaultWebSocketFactory,
}: {
  tenantSlug: TenantSlug;
  flushIntervalMs?: number;
  baseBackoffMs?: number;
  jitterFactor?: number;
  createWebSocket?: WebSocketFactory;
}): {
  connectionState: ConnectionState;
  sendCheckin: (ticketId: string) => boolean;
} {
  const queryClient = useQueryClient();
  const [connectionState, setConnectionState] = useState<ConnectionState>('reconnecting');
  const socketRef = useRef<WebSocketLike | null>(null);
  const createWebSocketRef = useRef(createWebSocket);
  createWebSocketRef.current = createWebSocket;

  useEffect(() => {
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

    function scheduleReconnect() {
      if (disposed || reconnectTimer !== null || document.visibilityState === 'hidden') {
        return;
      }
      setConnectionState('reconnecting');
      const delayMs = computeBackoffMs(attempt, baseBackoffMs, 15000, jitterFactor);
      attempt += 1;
      reconnectTimer = setTimeout(connect, delayMs);
    }

    function connect() {
      if (disposed || document.visibilityState === 'hidden') {
        setConnectionState('paused');
        return;
      }
      clearReconnectTimer();
      socketRef.current?.close();

      const socket = createWebSocketRef.current(
        `wss://api.antrerapi.test/v1/tenants/${tenantSlug}/queue/ws`,
      );
      socketRef.current = socket;

      socket.onopen = () => {
        if (!disposed) {
          attempt = 0;
          setConnectionState('connected');
        }
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as QueueEvent;
          if (parsed.ticket.tenantSlug === tenantSlug) {
            flusher.push(parsed);
          }
        } catch {
          // Abaikan frame JSON malformed.
        }
      };

      socket.onerror = () => {
        socket.close();
        scheduleReconnect();
      };

      socket.onclose = () => {
        scheduleReconnect();
      };
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        clearReconnectTimer();
        flusher.dispose();
        socketRef.current?.close();
        socketRef.current = null;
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
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [tenantSlug, flushIntervalMs, baseBackoffMs, jitterFactor, queryClient]);

  const sendCheckin = useCallback(
    (ticketId: string): boolean => {
      const socket = socketRef.current;
      if (!socket || connectionState !== 'connected') {
        return false;
      }
      socket.send(
        JSON.stringify({
          type: 'checkin_request',
          tenantSlug,
          ticketId,
        }),
      );
      return true;
    },
    [connectionState, tenantSlug],
  );

  return { connectionState, sendCheckin };
}
