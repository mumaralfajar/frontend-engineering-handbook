// File: src/app/core/auth.interceptor.ts
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthSessionService } from './auth-session.service';

export const FINCORE_TRUSTED_API_ORIGINS = new InjectionToken<readonly string[]>(
  'FINCORE_TRUSTED_API_ORIGINS',
  {
    providedIn: 'root',
    factory: () => ['https://api.fincore.test'],
  }
);

export function isTrustedAuthUrl(
  url: string,
  allowedOrigins: readonly string[]
): boolean {
  if (url.startsWith('/') && !url.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}

export const authRefreshInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthSessionService);
  const trustedOrigins = inject(FINCORE_TRUSTED_API_ORIGINS);
  const isRefreshCall = req.url.includes('/api/auth/refresh');
  const trusted = isTrustedAuthUrl(req.url, trustedOrigins);
  const current = auth.session();

  const authedReq =
    current && trusted && !isRefreshCall
      ? req.clone({
          setHeaders: { Authorization: `Bearer ${current.accessToken}` },
        })
      : req;

  return next(authedReq).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        trusted &&
        !isRefreshCall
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
