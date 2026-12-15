// File: src/api/booking-api.ts
import {
  mapBookingPageDtoToDomain,
  parseProblemDetails,
  type ApiProblemError,
  type PaginatedBookingsPage,
} from '../acl/booking-acl.ts';
import type { TenantSlug } from './booking-query-keys.ts';

export const API_BASE_URL = 'https://api.antrerapi.test/v1';

async function safeReadJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export class BookingApiError extends Error {
  readonly problem: ApiProblemError;

  constructor(problem: ApiProblemError) {
    super(problem.detail);
    this.name = 'BookingApiError';
    this.problem = problem;
  }
}

export async function fetchBookingsPage({
  tenantSlug,
  page,
  signal,
}: {
  tenantSlug: TenantSlug;
  page: number;
  signal?: AbortSignal;
}): Promise<PaginatedBookingsPage> {
  const response = await fetch(`${API_BASE_URL}/bookings?page=${page}`, {
    method: 'GET',
    headers: {
      'X-Tenant-Slug': tenantSlug,
      Accept: 'application/json',
    },
    ...(signal ? { signal } : {}),
  });

  const payload = await safeReadJson(response);
  if (!response.ok) {
    throw new BookingApiError(parseProblemDetails(payload, response.status));
  }

  return mapBookingPageDtoToDomain(payload);
}

export async function postBookingCheckin({
  tenantSlug,
  bookingId,
  idempotencyKey,
}: {
  tenantSlug: TenantSlug;
  bookingId: string;
  idempotencyKey: string;
}): Promise<{ bookingId: string; status: 'CHECKIN' }> {
  const response = await fetch(`${API_BASE_URL}/bookings/${bookingId}/checkin`, {
    method: 'POST',
    headers: {
      'X-Tenant-Slug': tenantSlug,
      'Idempotency-Key': idempotencyKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'checkin' }),
  });

  const payload = await safeReadJson(response);
  if (!response.ok) {
    throw new BookingApiError(parseProblemDetails(payload, response.status));
  }

  return { bookingId, status: 'CHECKIN' };
}
