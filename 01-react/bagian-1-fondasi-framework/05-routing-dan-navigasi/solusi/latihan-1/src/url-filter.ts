// File: src/url-filter.ts
export type FilterStatus = 'all' | 'waiting' | 'checked-in';

export interface ParsedFilterState {
  readonly status: FilterStatus;
  readonly staff: string;
  readonly page: number;
}

export function parseFilterParams(params: URLSearchParams): ParsedFilterState {
  const rawStatus = params.get('status');
  const status: FilterStatus =
    rawStatus === 'waiting' || rawStatus === 'checked-in' ? rawStatus : 'all';

  const staff = (params.get('staff') ?? '').trim();

  const rawPage = Number(params.get('page') ?? '1');
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  return { status, staff, page };
}

export function buildFilterQuery(next: Partial<ParsedFilterState>): URLSearchParams {
  const out = new URLSearchParams();
  if (next.status !== undefined && next.status !== 'all') {
    out.set('status', next.status);
  }
  if (next.staff !== undefined && next.staff.trim().length > 0) {
    out.set('staff', next.staff.trim());
  }
  if (next.page !== undefined && Number.isInteger(next.page) && next.page > 1) {
    out.set('page', String(next.page));
  }
  return out;
}
