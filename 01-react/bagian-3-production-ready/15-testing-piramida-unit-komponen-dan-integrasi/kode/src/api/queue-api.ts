// File: src/api/queue-api.ts
import type { QueueItem } from '../hooks/use-booking-filter.ts';

export const API_BASE_URL = 'https://api.antrerapi.test/v1';

async function safeReadJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export async function fetchQueue(signal?: AbortSignal): Promise<readonly QueueItem[]> {
  const res = await fetch(`${API_BASE_URL}/queue`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    ...(signal ? { signal } : {}),
  });
  const payload = (await safeReadJson(res)) as { items?: QueueItem[]; detail?: string } | null;
  if (!res.ok) {
    throw new Error(payload?.detail ?? `Gagal memuat antrean (HTTP ${res.status}).`);
  }
  return payload?.items ?? [];
}

export async function checkinQueueItem(id: string): Promise<{ id: string; status: 'CHECKIN' }> {
  const res = await fetch(`${API_BASE_URL}/queue/${encodeURIComponent(id)}/checkin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const payload = (await safeReadJson(res)) as { detail?: string } | null;
  if (!res.ok) {
    throw new Error(payload?.detail ?? `Check-in ditolak (HTTP ${res.status}).`);
  }
  return { id, status: 'CHECKIN' };
}
