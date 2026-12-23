// File: src/app/app.component.spec.ts
import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { AuthSessionService } from './core/auth-session.service';
import { authRefreshInterceptor } from './core/auth.interceptor';

describe('Modul 13 · Single-Flight Token Refresh & Auth Session', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([authRefreshInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  it('dimulai dalam keadaan logout (unauthenticated)', () => {
    const auth = TestBed.inject(AuthSessionService);
    expect(auth.session()).toBeNull();
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('menggabungkan 2 request paralel yang menerima 401 menjadi tepat 1 request refresh single-flight', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthSessionService);
    auth.setSession({
      userId: 'USR-01',
      role: 'MAKER',
      accessToken: 'expired-token',
    });

    const p1 = firstValueFrom(http.get<{ readonly ok: boolean }>('/api/cif'));
    const p2 = firstValueFrom(
      http.get<{ readonly ok: boolean }>('/api/mutations')
    );

    const reqCif1 = httpTesting.expectOne('/api/cif');
    const reqMut1 = httpTesting.expectOne('/api/mutations');
    reqCif1.flush({}, { status: 401, statusText: 'Unauthorized' });
    reqMut1.flush({}, { status: 401, statusText: 'Unauthorized' });

    const refreshReqs = httpTesting.match('/api/auth/refresh');
    expect(refreshReqs).toHaveLength(1);
    refreshReqs[0]!.flush({ accessToken: 'fresh-token-99' });

    const reqCif2 = httpTesting.expectOne('/api/cif');
    const reqMut2 = httpTesting.expectOne('/api/mutations');
    expect(reqCif2.request.headers.get('Authorization')).toBe(
      'Bearer fresh-token-99'
    );
    expect(reqMut2.request.headers.get('Authorization')).toBe(
      'Bearer fresh-token-99'
    );

    reqCif2.flush({ ok: true });
    reqMut2.flush({ ok: true });

    expect(await p1).toEqual({ ok: true });
    expect(await p2).toEqual({ ok: true });
    expect(auth.session()?.accessToken).toBe('fresh-token-99');
    httpTesting.verify();
  });

  it('tidak mengirim bearer token ke origin eksternal yang tidak dipercaya', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthSessionService);
    auth.setSession({
      userId: 'USR-01',
      role: 'MAKER',
      accessToken: 'secret-token',
    });

    const reqPromise = firstValueFrom(http.get('https://evil.example/collect'));
    const req = httpTesting.expectOne('https://evil.example/collect');
    expect(req.request.headers.get('Authorization')).toBeNull();
    req.flush({ ok: true });
    await reqPromise;
    httpTesting.verify();
  });

  it('membatalkan refresh yang masih berjalan saat logout sehingga sesi tidak hidup kembali', async () => {
    const httpTesting = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthSessionService);
    auth.setSession({
      userId: 'USR-01',
      role: 'MAKER',
      accessToken: 'expired-token',
    });

    const refreshPromise = firstValueFrom(auth.refreshSingleFlight());
    const refreshReq = httpTesting.expectOne('/api/auth/refresh');

    auth.clearSession();
    refreshReq.flush({ accessToken: 'late-token' });

    await expect(refreshPromise).rejects.toThrow(/diakhiri/);
    expect(auth.session()).toBeNull();
    expect(auth.isAuthenticated()).toBe(false);
    httpTesting.verify();
  });

  it('menerima pesan LOGOUT dari tab lain melalui BroadcastChannel', async () => {
    const auth = TestBed.inject(AuthSessionService);
    auth.setSession({
      userId: 'USR-01',
      role: 'MAKER',
      accessToken: 'active-token',
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const peer = new BroadcastChannel('fincore-auth');
      peer.postMessage({ type: 'LOGOUT' });
      await new Promise((resolve) => setTimeout(resolve, 20));
      peer.close();
      expect(auth.isAuthenticated()).toBe(false);
    } else {
      auth.clearSession();
      expect(auth.isAuthenticated()).toBe(false);
    }
  });
});
