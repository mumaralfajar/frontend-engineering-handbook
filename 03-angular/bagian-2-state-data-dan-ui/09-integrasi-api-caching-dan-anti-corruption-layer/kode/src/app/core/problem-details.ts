// File: src/app/core/problem-details.ts
export interface FinCoreProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly traceId?: string;
}

export function normalizeRfc9457Error(
  status: number,
  body: unknown
): FinCoreProblemDetails {
  if (typeof body === 'object' && body !== null) {
    const raw = body as Record<string, unknown>;
    return {
      type: typeof raw['type'] === 'string' ? raw['type'] : 'about:blank',
      title:
        typeof raw['title'] === 'string'
          ? raw['title']
          : 'Kesalahan Layanan FinCore',
      status: typeof raw['status'] === 'number' ? raw['status'] : status,
      detail:
        typeof raw['detail'] === 'string'
          ? raw['detail']
          : 'Permintaan ke layanan core banking gagal diproses.',
      traceId: typeof raw['traceId'] === 'string' ? raw['traceId'] : undefined,
    };
  }
  return {
    type: 'about:blank',
    title: 'Kesalahan Jaringan FinCore',
    status,
    detail: 'Respons server tidak berbentuk RFC 9457 Problem Details.',
  };
}
