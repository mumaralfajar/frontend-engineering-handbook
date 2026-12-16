// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FxTickerService } from './core/fx-ticker.service';

@Component({
  selector: 'fc-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Treasury · Kurs Valas &amp; Order Book Reaktif</h1>
      <p data-testid="pair">{{ ticker.latestRate().pair }}</p>
      <p data-testid="spread">Spread: Rp{{ ticker.spreadIdr() }}</p>
    </main>
  `,
})
export class AppComponent {
  readonly ticker = inject(FxTickerService);
}
