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
import {
  fincoreCorrelationInterceptor,
  rfc9457ErrorInterceptor,
} from './core/fincore-http.interceptors';
import type { FinCoreProblemDetails } from './core/problem-details';

describe('Modul 09 · httpResource, ACL & RFC 9457 HttpInterceptorFn', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(
          withInterceptors([
            fincoreCorrelationInterceptor,
            rfc9457ErrorInterceptor,
          ])
        ),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  it('memetakan DTO core banking lewat httpResource + ACL (BR-04 masked NIK & BR-02 integer)', async () => {
    const httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const req = httpTesting.expectOne('/api/v1/cif/CIF-001');
    expect(req.request.headers.get('X-FinCore-Channel')).toBe('BRANCH-WEB');
    req.flush({
      cif_no: 'CIF-001',
      full_name: 'Siti Rahma',
      nik_raw: '3171000000000001',
      balance_idr: 12500000,
      business_date_utc: '2026-12-16T02:00:00Z',
    });

    await fixture.whenStable();
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-testid="masked-nik"]')
        ?.textContent
    ).toContain('3171********0001');
    expect(
      fixture.nativeElement.querySelector('[data-testid="balance"]')
        ?.textContent
    ).toContain('12500000');
    httpTesting.verify();
  });

  it('menormalkan respons error backend menjadi RFC 9457 Problem Details', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);

    const requestPromise = firstValueFrom(http.get('/api/v1/cif/CIF-404')).catch(
      (err: FinCoreProblemDetails) => err
    );

    const req = httpTesting.expectOne('/api/v1/cif/CIF-404');
    req.flush(
      {
        type: 'https://fincore.internal/errors/cif-not-found',
        title: 'CIF Tidak Ditemukan',
        status: 404,
        detail: 'Nasabah CIF-404 tidak terdaftar di cabang aktif.',
      },
      { status: 404, statusText: 'Not Found' }
    );

    const problem = (await requestPromise) as FinCoreProblemDetails;
    expect(problem.status).toBe(404);
    expect(problem.title).toBe('CIF Tidak Ditemukan');
    httpTesting.verify();
  });
});
