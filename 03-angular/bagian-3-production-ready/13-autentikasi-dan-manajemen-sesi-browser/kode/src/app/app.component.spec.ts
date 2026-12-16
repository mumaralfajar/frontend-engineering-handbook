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

  it('menggabungkan 2 request paralel yang menerima 401 menjadi tepat 1 request refresh single-flight', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthSessionService);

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
});
