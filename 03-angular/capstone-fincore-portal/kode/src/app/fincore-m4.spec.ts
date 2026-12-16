// File: src/app/fincore-m4.spec.ts
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { featureFlagCanMatch } from './core/feature-flag.guard';
import { FeatureFlagsService } from './core/feature-flags.service';
import { RuntimeConfigService } from './core/runtime-config.service';
import { OfflineOutboxService } from './libs/outbox/data-access/offline-outbox.service';
import { OutboxStatusComponent } from './libs/outbox/feature/outbox-status.component';
import { FincoreBadgeComponent } from './libs/shared/ui/fincore-badge.component';

describe('FinCore Portal Milestone M4', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('memuat /config.json secara runtime via RuntimeConfigService tanpa rebuild', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    const service = TestBed.inject(RuntimeConfigService);
    const httpMock = TestBed.inject(HttpTestingController);

    const loadPromise = service.loadConfig();
    const req = httpMock.expectOne('/config.json');
    expect(req.request.method).toBe('GET');
    req.flush({
      apiBaseUrl: 'https://api.fincore.internal/v2',
      environment: 'staging',
      branchCode: 'SBY-004',
      featureFlags: { offlineOutbox: true, pwaCache: true },
    });

    await loadPromise;
    expect(service.config().apiBaseUrl).toBe('https://api.fincore.internal/v2');
    expect(service.config().branchCode).toBe('SBY-004');
    httpMock.verify();
  });

  it('menolak PII mentah (BR-04), menduplikasi aman (BR-03), dan mengirim outbox saat online', async () => {
    TestBed.configureTestingModule({});
    const outbox = TestBed.inject(OfflineOutboxService);

    expect(() =>
      outbox.enqueue('CIF-901', 'Update alamat NIK 3275012345678901')
    ).toThrow(/BR-04/);

    const first = outbox.enqueue('CIF-901', 'Permintaan verifikasi cabang');
    const duplicate = outbox.enqueue('CIF-901', 'Permintaan verifikasi cabang');
    expect(duplicate.idempotencyKey).toBe(first.idempotencyKey);
    expect(outbox.queue()).toHaveLength(1);

    const delivered: string[] = [];
    const flushed = await outbox.flush(async (draft) => {
      delivered.push(draft.idempotencyKey);
    });

    expect(flushed).toBe(1);
    expect(delivered).toEqual([first.idempotencyKey]);
    expect(outbox.queue()).toHaveLength(0);
  });

  it('merender FincoreBadgeComponent dengan label dan atribut tone', async () => {
    await TestBed.configureTestingModule({
      imports: [FincoreBadgeComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(FincoreBadgeComponent);
    fixture.componentRef.setInput('label', 'Offline Outbox Aktif');
    fixture.componentRef.setInput('tone', 'offline');
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('.fc-badge') as HTMLElement;
    expect(badge.textContent?.trim()).toBe('Offline Outbox Aktif');
    expect(badge.getAttribute('data-tone')).toBe('offline');
  });

  it('mengevaluasi FeatureFlagsService, featureFlagCanMatch, dan merender OutboxStatusComponent', async () => {
    await TestBed.configureTestingModule({
      imports: [OutboxStatusComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const runtimeConfig = TestBed.inject(RuntimeConfigService);
    const flags = TestBed.inject(FeatureFlagsService);
    const guard = featureFlagCanMatch('offlineOutbox');

    expect(flags.isEnabled('offlineOutbox')).toBe(true);
    expect(
      TestBed.runInInjectionContext(() => guard({ path: 'outbox' }, [], {} as never))
    ).toBe(true);

    runtimeConfig.config.set({
      ...runtimeConfig.config(),
      featureFlags: { offlineOutbox: false, pwaCache: true },
    });

    expect(flags.isEnabled('offlineOutbox')).toBe(false);
    expect(
      TestBed.runInInjectionContext(() => guard({ path: 'outbox' }, [], {} as never))
    ).toBe(false);

    const fixture = TestBed.createComponent(OutboxStatusComponent);
    fixture.detectChanges();
    const badge = fixture.nativeElement.querySelector('.fc-badge') as HTMLElement;
    expect(badge.textContent?.trim()).toBe('Antrean Outbox: 0');
  });
});
