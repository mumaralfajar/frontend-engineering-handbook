// File: src/app/fincore-m3.spec.ts
import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import {
  CSP_NONCE,
  ErrorHandler,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from './app.routes';
import { AuthSessionService } from './core/auth-session.service';
import { fincoreRfc9457Interceptor } from './core/fincore-http.interceptor';
import {
  FinCoreGlobalErrorHandler,
  FinCoreObservabilityService,
  traceAndAuthInterceptor,
} from './core/observability.service';

describe('Capstone FinCore Portal · Milestone M3', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: CSP_NONCE, useValue: 'fincore-m3-csp-nonce' },
        { provide: ErrorHandler, useClass: FinCoreGlobalErrorHandler },
        provideHttpClient(
          withInterceptors([fincoreRfc9457Interceptor, traceAndAuthInterceptor])
        ),
        provideHttpClientTesting(),
        provideRouter(routes),
      ],
    }).compileComponents();
  });

  it('menjalankan single-flight refresh pada 401 paralel, propagasi traceparent, dan redaksi NIK BR-04 di ErrorHandler', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthSessionService);
    const errorHandler = TestBed.inject(ErrorHandler);
    const observability = TestBed.inject(FinCoreObservabilityService);

    expect(auth.session()).toBeNull();
    auth.setSession({
      userId: 'MKR-01',
      role: 'MAKER',
      accessToken: 'm3-expired-token',
    });

    expect(TestBed.inject(CSP_NONCE)).toBe('fincore-m3-csp-nonce');

    const p1 = firstValueFrom(http.get<{ readonly ok: boolean }>('/api/v1/cif'));
    const p2 = firstValueFrom(
      http.get<{ readonly ok: boolean }>('/api/v1/limits')
    );

    const req1 = httpTesting.expectOne('/api/v1/cif');
    const req2 = httpTesting.expectOne('/api/v1/limits');
    expect(req1.request.headers.get('traceparent')).toMatch(
      /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/
    );
    expect(req1.request.headers.get('X-Correlation-Id')).toMatch(/^fc-/);

    req1.flush({}, { status: 401, statusText: 'Unauthorized' });
    req2.flush({}, { status: 401, statusText: 'Unauthorized' });

    const refreshReqs = httpTesting.match('/api/auth/refresh');
    expect(refreshReqs).toHaveLength(1);
    refreshReqs[0]!.flush({ accessToken: 'm3-refreshed-token' });

    const retry1 = httpTesting.expectOne('/api/v1/cif');
    const retry2 = httpTesting.expectOne('/api/v1/limits');
    retry1.flush({ ok: true });
    retry2.flush({ ok: true });

    expect(await p1).toEqual({ ok: true });
    expect(await p2).toEqual({ ok: true });
    httpTesting.verify();

    errorHandler.handleError(
      new Error('Gagal audit NIK 3171000000000001 di layanan core')
    );
    expect(observability.logs()).toHaveLength(1);
    expect(observability.logs()[0]!.message).toContain('3171********0001');
    expect(observability.logs()[0]!.message).not.toContain('3171000000000001');
  });

  it('tidak mengirim bearer token ke origin asing dan membatalkan refresh yang tertunda saat logout', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthSessionService);

    auth.setSession({
      userId: 'MKR-01',
      role: 'MAKER',
      accessToken: 'secret-m3-token',
    });

    const externalPromise = firstValueFrom(http.get('https://evil.example/leak'));
    const externalReq = httpTesting.expectOne('https://evil.example/leak');
    expect(externalReq.request.headers.get('Authorization')).toBeNull();
    externalReq.flush({ ok: true });
    await externalPromise;

    const refreshPromise = firstValueFrom(auth.refreshSingleFlight());
    const refreshReq = httpTesting.expectOne('/api/auth/refresh');
    auth.clearSession();
    refreshReq.flush({ accessToken: 'late-token' });
    await expect(refreshPromise).rejects.toThrow(/diakhiri/);
    expect(auth.session()).toBeNull();
    httpTesting.verify();
  });

  it('memisahkan portal maker vs checker dengan CanMatchFn BR-01', async () => {
    const auth = TestBed.inject(AuthSessionService);
    const router = TestBed.inject(Router);

    auth.setSession({
      userId: 'MKR-01',
      role: 'MAKER',
      accessToken: 'token-maker',
    });
    await expect(
      router.navigateByUrl('/checker-approval')
    ).rejects.toThrow(/NG04002/);

    auth.setSession({
      userId: 'CHK-01',
      role: 'CHECKER',
      accessToken: 'token-checker',
    });
    const allowed = await router.navigateByUrl('/checker-approval');
    expect(allowed).toBe(true);
  });
});
