// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { Observable, shareReplay } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';
import { FxTickerService } from './core/fx-ticker.service';

describe('Modul 27 · RxJS & Reactive Architecture Finansial', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('mengakumulasi order book via scan, mengunci kurs via withLatestFrom, dan sinkron ke Signal', () => {
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [...appConfig.providers],
    });

    const fixture = TestBed.createComponent(AppComponent);
    const ticker = TestBed.inject(FxTickerService);
    fixture.detectChanges();

    const bookCounts: number[] = [];
    const subBook = ticker.orderBook$.subscribe((state) =>
      bookCounts.push(state.tickCount)
    );

    const conversions: number[] = [];
    const subConv = ticker.conversionResult$.subscribe((res) =>
      conversions.push(res.idrAmount)
    );

    ticker.pushTick({ pair: 'USD/IDR', bid: 16000, ask: 16040 });
    ticker.pushTick({ pair: 'USD/IDR', bid: 16010, ask: 16075 });
    ticker.submitConversion(100);
    fixture.detectChanges();

    expect(bookCounts).toEqual([1, 2]);
    expect(conversions).toEqual([1607500]);
    expect(ticker.spreadIdr()).toBe(65);

    subBook.unsubscribe();
    subConv.unsubscribe();
  });

  it('melepas koneksi upstream saat shareReplay memakai refCount: true', () => {
    let tornDown = false;
    const source$ = new Observable<number>((subscriber) => {
      subscriber.next(1);
      return () => {
        tornDown = true;
      };
    }).pipe(shareReplay({ bufferSize: 1, refCount: true }));

    const sub = source$.subscribe();
    expect(tornDown).toBe(false);
    sub.unsubscribe();
    expect(tornDown).toBe(true);
  });
});
