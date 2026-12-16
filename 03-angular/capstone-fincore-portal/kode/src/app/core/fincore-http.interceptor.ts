// File: src/app/core/fincore-http.interceptor.ts
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

export interface FinCoreProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
}

export interface CoreMutationDto {
  readonly seq_no: number;
  readonly tx_id: string;
  readonly maker_id: string;
  readonly amount_idr: number;
  readonly status: 'PENDING' | 'APPROVED';
}

export interface FinCoreMutationDomain {
  readonly sequenceNo: number;
  readonly id: string;
  readonly makerId: string;
  readonly amountIdr: number;
  readonly status: 'pending' | 'approved';
}

export function mapMutationDtoToDomain(
  dto: CoreMutationDto
): FinCoreMutationDomain {
  if (!Number.isInteger(dto.amount_idr) || dto.amount_idr < 0) {
    throw new Error('BR-02: Nominal mutasi wajib integer Rupiah non-negatif.');
  }
  return {
    sequenceNo: dto.seq_no,
    id: dto.tx_id,
    makerId: dto.maker_id,
    amountIdr: dto.amount_idr,
    status: dto.status === 'APPROVED' ? 'approved' : 'pending',
  };
}

export function normalizeRfc9457(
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
          : 'Kesalahan Core Banking FinCore',
      status: typeof raw['status'] === 'number' ? raw['status'] : status,
      detail:
        typeof raw['detail'] === 'string'
          ? raw['detail']
          : 'Permintaan gagal diproses oleh layanan core banking.',
    };
  }
  return {
    type: 'about:blank',
    title: `HTTP ${status}`,
    status,
    detail: 'Respons server tidak berbentuk RFC 9457 Problem Details.',
  };
}

export const fincoreRfc9457Interceptor: HttpInterceptorFn = (req, next) => {
  const cloned = req.clone({
    setHeaders: { 'X-FinCore-Channel': 'PORTAL-M2' },
  });
  return next(cloned).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        return throwError(() => normalizeRfc9457(err.status, err.error));
      }
      return throwError(() => err);
    })
  );
};
