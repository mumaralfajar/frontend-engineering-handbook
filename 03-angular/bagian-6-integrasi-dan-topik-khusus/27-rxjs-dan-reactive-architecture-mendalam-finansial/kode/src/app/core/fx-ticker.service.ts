// File: src/app/core/fx-ticker.service.ts
import { computed, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, scan, shareReplay, Subject, withLatestFrom } from 'rxjs';

export interface FxTick {
  readonly pair: string;
  readonly bid: number;
  readonly ask: number;
}

export interface OrderBookState {
  readonly tickCount: number;
  readonly latest: FxTick;
}

@Injectable({ providedIn: 'root' })
export class FxTickerService {
  private readonly tickSubject = new Subject<FxTick>();
  private readonly submitSubject = new Subject<number>();

  readonly rate$ = this.tickSubject
    .asObservable()
    .pipe(shareReplay({ bufferSize: 1, refCount: true }));

  readonly orderBook$ = this.rate$.pipe(
    scan(
      (acc: OrderBookState, tick: FxTick) => ({
        tickCount: acc.tickCount + 1,
        latest: tick,
      }),
      {
        tickCount: 0,
        latest: { pair: 'USD/IDR', bid: 15800, ask: 15850 },
      }
    ),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  readonly conversionResult$ = this.submitSubject.pipe(
    withLatestFrom(this.rate$),
    map(([usdAmount, tick]) => ({
      usdAmount,
      idrAmount: Math.round(usdAmount * tick.ask),
      pair: tick.pair,
    }))
  );

  readonly latestRate = toSignal(this.rate$, {
    initialValue: { pair: 'USD/IDR', bid: 15800, ask: 15850 },
  });

  readonly spreadIdr = computed(
    () => this.latestRate().ask - this.latestRate().bid
  );

  pushTick(tick: FxTick): void {
    this.tickSubject.next(tick);
  }

  submitConversion(usdAmount: number): void {
    this.submitSubject.next(usdAmount);
  }
}
