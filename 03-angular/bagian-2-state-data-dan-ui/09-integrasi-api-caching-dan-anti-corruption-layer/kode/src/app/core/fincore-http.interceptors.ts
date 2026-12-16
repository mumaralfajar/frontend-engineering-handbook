// File: src/app/core/fincore-http.interceptors.ts
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { normalizeRfc9457Error } from './problem-details';

export const fincoreCorrelationInterceptor: HttpInterceptorFn = (req, next) => {
  const cloned = req.clone({
    setHeaders: {
      'X-FinCore-Channel': 'BRANCH-WEB',
    },
  });
  return next(cloned);
};

export const rfc9457ErrorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        const problem = normalizeRfc9457Error(err.status, err.error);
        return throwError(() => problem);
      }
      return throwError(() => err);
    })
  );
};
