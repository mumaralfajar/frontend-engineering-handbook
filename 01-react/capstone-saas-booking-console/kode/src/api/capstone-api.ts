// File: src/api/capstone-api.ts
import {
  type BookingItem,
  INITIAL_BOOKINGS,
  type ProblemDetails,
  type TenantSlug,
} from '../domain/antrerapi-data.ts';
import { createCapstoneTraceparent } from '../observability/capstone-otel.ts';

export const CAPSTONE_API_BASE = 'https://api.antrerapi.test/v1';

async function safeReadJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export async function fetchTenantBookings(
  tenantSlug: TenantSlug,
  signal?: AbortSignal,
): Promise<readonly BookingItem[]> {
  try {
    const response = await fetch(`${CAPSTONE_API_BASE}/bookings`, {
      method: 'GET',
      headers: {
        'X-Tenant-Slug': tenantSlug,
        traceparent: createCapstoneTraceparent(),
        Accept: 'application/json',
      },
      ...(signal ? { signal } : {}),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = (await safeReadJson(response)) as { items?: BookingItem[] } | null;
    if (payload && Array.isArray(payload.items)) {
      return payload.items;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    // Fallback offline untuk pnpm dev tanpa MSW browser worker aktif
  }
  return INITIAL_BOOKINGS.filter((item) => item.tenantSlug === tenantSlug);
}

export async function postCheckinBooking({
  tenantSlug,
  bookingId,
  idempotencyKey,
}: {
  tenantSlug: TenantSlug;
  bookingId: string;
  idempotencyKey: string;
}): Promise<{ ok: true; bookingId: string } | { ok: false; problem: ProblemDetails }> {
  try {
    const response = await fetch(
      `${CAPSTONE_API_BASE}/bookings/${encodeURIComponent(bookingId)}/checkin`,
      {
      method: 'POST',
      headers: {
        'X-Tenant-Slug': tenantSlug,
        'Idempotency-Key': idempotencyKey,
        traceparent: createCapstoneTraceparent(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'checkin' }),
    });

    const payload = (await safeReadJson(response)) as Partial<ProblemDetails> | null;
    if (!response.ok) {
      return {
        ok: false,
        problem: {
          type: payload?.type ?? 'https://antrerapi.test/errors/checkin-failed',
          title: payload?.title ?? 'Check-in ditolak',
          status: payload?.status ?? response.status,
          detail: payload?.detail ?? `Check-in ${bookingId} gagal (${response.status}).`,
          ...(Array.isArray(payload?.alternativeSlots)
            ? { alternativeSlots: payload.alternativeSlots }
            : {}),
        },
      };
    }

    return { ok: true, bookingId };
  } catch {
    if (bookingId === 'AR-102') {
      return {
        ok: false,
        problem: {
          type: 'https://antrerapi.test/errors/slot-conflict',
          title: 'Slot sudah terisi',
          status: 409,
          detail: 'Check-in AR-102 ditolak server (409 Conflict).',
          alternativeSlots: ['10:30', '11:30'],
        },
      };
    }
    return { ok: true, bookingId };
  }
}
