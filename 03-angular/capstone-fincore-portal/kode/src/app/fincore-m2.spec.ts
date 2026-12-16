// File: src/app/fincore-m2.spec.ts
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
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
import {
  DeferBlockBehavior,
  DeferBlockState,
  TestBed,
} from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type FinCoreProblemDetails,
  fincoreRfc9457Interceptor,
} from './core/fincore-http.interceptor';
import { LiveMutationService } from './core/live-mutation.service';
import { MutationQueueComponent } from './features/mutations/mutation-queue.component';
import { MutationQueueHarness } from './features/mutations/mutation-queue.harness';
import { FinCorePortalStore } from './store/fincore-portal.store';

describe('Capstone FinCore Portal · Milestone M2', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MutationQueueComponent],
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([fincoreRfc9457Interceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('mengintegrasikan httpResource + ACL, SignalStore BR-01, Material/CDK ComponentHarness, dan @defer', async () => {
    const httpTesting = TestBed.inject(HttpTestingController);
    const store = TestBed.inject(FinCorePortalStore);
    const fixture = TestBed.createComponent(MutationQueueComponent);
    fixture.detectChanges();

    const req = httpTesting.expectOne('/api/v1/mutations/snapshot');
    expect(req.request.headers.get('X-FinCore-Channel')).toBe('PORTAL-M2');
    req.flush([
      {
        seq_no: 1,
        tx_id: 'MUT-M2-1',
        maker_id: 'MKR-01',
        amount_idr: 3000000,
        status: 'PENDING',
      },
    ]);

    const harness = await TestbedHarnessEnvironment.harnessForFixture(
      fixture,
      MutationQueueHarness
    );

    await fixture.whenStable();
    fixture.detectChanges();

    expect(await harness.getPendingText()).toContain('1');
    // BR-01: maker yang sama ditolak
    expect(store.approveMutation('MUT-M2-1', 'MKR-01')).toBe(false);
    expect(store.lastError()).toContain('BR-01');

    // Otorisasi melalui Material M3 + CDK A11y dialog via ComponentHarness
    await harness.clickAuthorizeFor('MUT-M2-1');
    const dialogEl = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialogEl?.getAttribute('aria-modal')).toBe('true');
    expect(await harness.confirmApproveIfVisible()).toBe(true);
    expect(await harness.getPendingText()).toContain('0');

    // @defer panel risiko
    expect(
      fixture.nativeElement.querySelector('[data-testid="risk-placeholder"]')
    ).not.toBeNull();
    const deferBlocks = await fixture.getDeferBlocks();
    await deferBlocks[0]!.render(DeferBlockState.Complete);
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="risk-panel"]')
    ).not.toBeNull();

    httpTesting.verify();
  });

  it('menormalkan error HTTP menjadi RFC 9457 Problem Details dan meredam burst live stream dengan bufferTime', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);

    const errPromise = firstValueFrom(http.get('/api/v1/mutations/fail')).catch(
      (e: FinCoreProblemDetails) => e
    );
    const failReq = httpTesting.expectOne('/api/v1/mutations/fail');
    failReq.flush(
      {
        type: 'https://fincore.internal/errors/upstream',
        title: 'Core Banking Sibuk',
        status: 503,
        detail: 'Silakan coba kembali.',
      },
      { status: 503, statusText: 'Service Unavailable' }
    );
    const problem = (await errPromise) as FinCoreProblemDetails;
    expect(problem.status).toBe(503);
    expect(problem.title).toBe('Core Banking Sibuk');
    httpTesting.verify();

    vi.useFakeTimers();
    const store = TestBed.inject(FinCorePortalStore);
    const live = TestBed.inject(LiveMutationService);
    const fixture = TestBed.createComponent(MutationQueueComponent);
    fixture.detectChanges();

    for (let i = 10; i < 30; i++) {
      live.pushDelta({
        sequenceNo: i,
        id: `MUT-LIVE-${i}`,
        makerId: 'MKR-02',
        amountIdr: 50000,
        status: 'pending',
      });
    }
    vi.advanceTimersByTime(100);
    fixture.detectChanges();

    expect(store.pendingCount()).toBe(20);
    expect(store.batchIngestCount()).toBe(1);
    httpTesting.match('/api/v1/mutations/snapshot');
  });
});
