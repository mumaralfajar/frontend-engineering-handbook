// File: src/rfc9457.ts
export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
}

export function normalizeProblemDetails(
  httpStatus: number,
  payload: unknown
): ProblemDetails {
  if (typeof payload === 'object' && payload !== null) {
    const obj = payload as Record<string, unknown>;
    return {
      type: typeof obj['type'] === 'string' ? obj['type'] : 'about:blank',
      title:
        typeof obj['title'] === 'string' ? obj['title'] : `HTTP ${httpStatus}`,
      status: typeof obj['status'] === 'number' ? obj['status'] : httpStatus,
      detail:
        typeof obj['detail'] === 'string'
          ? obj['detail']
          : 'Terjadi kegagalan pada layanan FinCore.',
    };
  }
  return {
    type: 'about:blank',
    title: `HTTP ${httpStatus}`,
    status: httpStatus,
    detail: 'Payload error bukan JSON RFC 9457.',
  };
}
