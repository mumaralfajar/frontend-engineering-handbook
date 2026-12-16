// File: src/app/core/auth-session.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import {
  type Observable,
  catchError,
  finalize,
  map,
  shareReplay,
  tap,
  throwError,
} from 'rxjs';

export type FinCorePortalRole = 'MAKER' | 'CHECKER';

export interface FinCoreAuthSession {
  readonly userId: string;
  readonly role: FinCorePortalRole;
  readonly accessToken: string;
}

@Injectable({ providedIn: 'root' })
export class AuthSessionService {
  private readonly http = inject(HttpClient);
  private readonly sessionSignal = signal<FinCoreAuthSession | null>({
    userId: 'MKR-01',
    role: 'MAKER',
    accessToken: 'm3-initial-token',
  });
  private inFlightRefresh$: Observable<string> | null = null;

  readonly session = this.sessionSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.sessionSignal() !== null);

  setSession(session: FinCoreAuthSession | null): void {
    this.sessionSignal.set(session);
  }

  clearSession(): void {
    this.sessionSignal.set(null);
  }

  refreshSingleFlight(): Observable<string> {
    if (!this.inFlightRefresh$) {
      this.inFlightRefresh$ = this.http
        .post<{ readonly accessToken: string }>('/api/auth/refresh', {})
        .pipe(
          map((res) => res.accessToken),
          tap((newToken) => {
            const current = this.sessionSignal();
            if (current) {
              this.sessionSignal.set({ ...current, accessToken: newToken });
            }
          }),
          catchError((err: unknown) => {
            this.clearSession();
            return throwError(() => err);
          }),
          finalize(() => {
            this.inFlightRefresh$ = null;
          }),
          shareReplay(1)
        );
    }
    return this.inFlightRefresh$;
  }
}
