// File: src/app/core/auth.interceptor.ts
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthSessionService } from './auth-session.service';

export const authRefreshInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthSessionService);
  const current = auth.session();
  const authedReq =
    current && !req.url.includes('/api/auth/refresh')
      ? req.clone({
          setHeaders: { Authorization: `Bearer ${current.accessToken}` },
        })
      : req;

  return next(authedReq).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        !req.url.includes('/api/auth/refresh')
      ) {
        return auth.refreshSingleFlight().pipe(
          switchMap((newToken) =>
            next(
              req.clone({
                setHeaders: { Authorization: `Bearer ${newToken}` },
              })
            )
          )
        );
      }
      return throwError(() => err);
    })
  );
};
