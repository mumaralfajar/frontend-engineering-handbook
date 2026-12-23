// File: src/app/core/observability.service.ts
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { type ErrorHandler, InjectionToken, Injectable, inject, signal } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthSessionService } from './auth-session.service';

export const FINCORE_TRUSTED_API_ORIGINS = new InjectionToken<readonly string[]>(
  'FINCORE_TRUSTED_API_ORIGINS',
  {
    providedIn: 'root',
    factory: () => ['https://api.fincore.test'],
  }
);

export function isTrustedFinCoreUrl(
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

export interface FinCoreTelemetryEntry {
  readonly traceparent: string;
  readonly correlationId: string;
  readonly message: string;
}

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createW3cTraceparent(): string {
  return `00-${randomHex(16)}-${randomHex(8)}-01`;
}

export function redactPiiBr04(text: string): string {
  return text.replace(/\b(\d{4})\d{8}(\d{4})\b/g, '$1********$2');
}

@Injectable({ providedIn: 'root' })
export class FinCoreObservabilityService {
  private readonly logsSignal = signal<readonly FinCoreTelemetryEntry[]>([]);
  readonly logs = this.logsSignal.asReadonly();

  recordError(error: unknown): void {
    const raw =
      error instanceof Error ? error.message : String(error ?? 'Unknown error');
    this.logsSignal.update((list) => [
      ...list,
      {
        traceparent: createW3cTraceparent(),
        correlationId: `fc-${randomHex(6)}`,
        message: redactPiiBr04(raw),
      },
    ]);
  }
}

@Injectable()
export class FinCoreGlobalErrorHandler implements ErrorHandler {
  private readonly observability = inject(FinCoreObservabilityService);

  handleError(error: unknown): void {
    this.observability.recordError(error);
  }
}

export const traceAndAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthSessionService);
  const trustedOrigins = inject(FINCORE_TRUSTED_API_ORIGINS);
  const trusted = isTrustedFinCoreUrl(req.url, trustedOrigins);
  const isRefreshCall = req.url.includes('/api/auth/refresh');
  const current = auth.session();
  const headers: Record<string, string> = {
    traceparent: createW3cTraceparent(),
    'X-Correlation-Id': `fc-${randomHex(6)}`,
  };
  if (current && trusted && !isRefreshCall) {
    headers['Authorization'] = `Bearer ${current.accessToken}`;
  }

  return next(req.clone({ setHeaders: headers })).pipe(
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
                setHeaders: {
                  ...headers,
                  Authorization: `Bearer ${newToken}`,
                },
              })
            )
          )
        );
      }
      return throwError(() => err);
    })
  );
};
