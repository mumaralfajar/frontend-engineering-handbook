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

export type FinCoreRole = 'MAKER' | 'CHECKER';

export interface AuthSession {
  readonly userId: string;
  readonly role: FinCoreRole;
  readonly accessToken: string;
}

@Injectable({ providedIn: 'root' })
export class AuthSessionService {
  private readonly http = inject(HttpClient);
  private readonly sessionSignal = signal<AuthSession | null>({
    userId: 'USR-01',
    role: 'MAKER',
    accessToken: 'initial-token',
  });
  private inFlightRefresh$: Observable<string> | null = null;

  readonly session = this.sessionSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.sessionSignal() !== null);

  setSession(session: AuthSession | null): void {
    this.sessionSignal.set(session);
  }

  clearSession(): void {
    this.sessionSignal.set(null);
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('fincore-auth');
      ch.postMessage({ type: 'LOGOUT' });
      ch.close();
    }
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
