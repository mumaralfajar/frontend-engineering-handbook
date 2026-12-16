// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { OfflineOutboxService } from './core/offline-outbox.service';

describe('Modul 24 · PWA Offline Outbox (BR-03 & BR-04)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('mendeduplikasi idempotencyKey BR-03, menolak NIK BR-04, dan mem-flush saat online', async () => {
    const outbox = TestBed.inject(OfflineOutboxService);
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    expect(() =>
      outbox.enqueue({
        idempotencyKey: 'KEY-BAD',
        cif: 'CIF-01',
        amountIdr: 50000,
        note: 'NIK 3171000000000001',
      })
    ).toThrow(/BR-04/);

    expect(
      outbox.enqueue({
        idempotencyKey: 'KEY-1',
        cif: 'CIF-01',
        amountIdr: 250000,
        note: 'Setoran cabang',
      })
    ).toBe(true);
    expect(
      outbox.enqueue({
        idempotencyKey: 'KEY-1',
        cif: 'CIF-01',
        amountIdr: 250000,
        note: 'Duplikat klik',
      })
    ).toBe(false);
    expect(outbox.queue()).toHaveLength(1);

    const flushed = await outbox.flushWhenOnline(async () => {});
    expect(flushed).toBe(1);
    expect(outbox.queue()).toHaveLength(0);
  });
});
