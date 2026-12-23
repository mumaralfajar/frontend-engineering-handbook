// File: src/app/core/auth-session.service.ts
import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  type Observable,
  catchError,
  finalize,
  map,
  shareReplay,
  switchMap,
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
  private readonly destroyRef = inject(DestroyRef);
  private readonly sessionSignal = signal<FinCoreAuthSession | null>(null);
  private readonly authChannel =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('fincore-auth') : null;
  private inFlightRefresh$: Observable<string> | null = null;
  private sessionEpoch = 0;

  readonly session = this.sessionSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.sessionSignal() !== null);

  constructor() {
    if (this.authChannel) {
      const onMessage = (event: MessageEvent<{ readonly type?: string }>) => {
        if (event.data?.type === 'LOGOUT') {
          this.clearSessionLocal();
        }
      };
      this.authChannel.addEventListener('message', onMessage);
      this.destroyRef.onDestroy(() => {
        this.authChannel?.removeEventListener('message', onMessage);
        this.authChannel?.close();
      });
    }
  }

  setSession(session: FinCoreAuthSession | null): void {
    if (session === null) {
      this.clearSessionLocal();
      return;
    }
    this.sessionEpoch += 1;
    this.inFlightRefresh$ = null;
    this.sessionSignal.set(session);
  }

  private clearSessionLocal(): void {
    this.sessionEpoch += 1;
    this.inFlightRefresh$ = null;
    this.sessionSignal.set(null);
  }

  clearSession(): void {
    this.clearSessionLocal();
    this.authChannel?.postMessage({ type: 'LOGOUT' });
  }

  refreshSingleFlight(): Observable<string> {
    if (!this.inFlightRefresh$) {
      const startEpoch = this.sessionEpoch;
      this.inFlightRefresh$ = this.http
        .post<{ readonly accessToken: string }>('/api/auth/refresh', {})
        .pipe(
          map((res) => res.accessToken),
          switchMap((newToken) => {
            if (this.sessionEpoch !== startEpoch) {
              return throwError(
                () => new Error('Sesi telah diakhiri sebelum refresh selesai.')
              );
            }
            return [newToken];
          }),
          tap((newToken) => {
            if (this.sessionEpoch === startEpoch) {
              const current = this.sessionSignal();
              if (current) {
                this.sessionSignal.set({ ...current, accessToken: newToken });
              }
            }
          }),
          catchError((err: unknown) => {
            if (this.sessionEpoch === startEpoch) {
              this.clearSession();
            }
            return throwError(() => err);
          }),
          finalize(() => {
            if (this.sessionEpoch === startEpoch) {
              this.inFlightRefresh$ = null;
            }
          }),
          shareReplay(1)
        );
    }
    return this.inFlightRefresh$;
  }
}
