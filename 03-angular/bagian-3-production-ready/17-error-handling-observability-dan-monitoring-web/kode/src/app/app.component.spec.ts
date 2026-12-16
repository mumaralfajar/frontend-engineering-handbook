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
import { ErrorHandler, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { FinCoreGlobalErrorHandler } from './core/global-error.handler';
import { TelemetryService } from './core/telemetry.service';
import { tracePropagationInterceptor } from './core/trace-propagation.interceptor';

describe('Modul 17 · Global ErrorHandler, PII Redaction & W3C Traceparent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: ErrorHandler, useClass: FinCoreGlobalErrorHandler },
        provideHttpClient(withInterceptors([tracePropagationInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  it('menyuntikkan traceparent W3C + X-Correlation-Id dan menyensor NIK di ErrorHandler global', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);
    const errorHandler = TestBed.inject(ErrorHandler);
    const telemetry = TestBed.inject(TelemetryService);

    const reqPromise = firstValueFrom(http.get('/api/v1/health'));
    const req = httpTesting.expectOne('/api/v1/health');
    expect(req.request.headers.get('traceparent')).toMatch(
      /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/
    );
    expect(req.request.headers.get('X-Correlation-Id')).toMatch(/^fc-/);
    req.flush({ status: 'UP' });
    await reqPromise;
    httpTesting.verify();

    errorHandler.handleError(
      new Error('Timeout saat cek NIK 3171000000000001 ke core banking')
    );
    expect(telemetry.logs()).toHaveLength(1);
    expect(telemetry.logs()[0]!.redactedMessage).toContain('3171********0001');
    expect(telemetry.logs()[0]!.redactedMessage).not.toContain(
      '3171000000000001'
    );
  });
});
