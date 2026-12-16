// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppComponent } from './app.component';
import { MutationStreamService } from './core/mutation-stream.service';
import { MutationFeedStore } from './store/mutation-feed.store';

describe('Modul 11 · Real-time Backpressure & SignalStore Reconciliation', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('meredam burst 50 event dengan bufferTime menjadi 1 batch update idempoten ke SignalStore', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const stream = TestBed.inject(MutationStreamService);
    const feed = TestBed.inject(MutationFeedStore);

    feed.loadSnapshot([{ sequenceNo: 1, accountNo: '101-01', deltaIdr: 100000 }]);
    fixture.detectChanges();

    for (let seq = 1; seq <= 50; seq++) {
      stream.emitEvent({
        sequenceNo: seq,
        accountNo: '101-01',
        deltaIdr: 10000,
      });
    }

    // Sebelum jendela 100ms selesai, batch belum masuk ke store
    expect(feed.totalCount()).toBe(1);

    vi.advanceTimersByTime(100);
    fixture.detectChanges();

    // seq=1 dideduplikasi sehingga total menjadi 50, dan batchUpdateCount naik tepat 1x (1 snapshot + 1 batch)
    expect(feed.totalCount()).toBe(50);
    expect(feed.batchUpdateCount()).toBe(2);
    expect(feed.lastSequenceNo()).toBe(50);
    expect(
      fixture.nativeElement.querySelector('[data-testid="total-count"]')
        ?.textContent
    ).toContain('50');
  });
});
