// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TransferPanelComponent } from './libs/transfer/feature/transfer-panel.component';

@Component({
  selector: 'fc-root',
  imports: [TransferPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M18 · Arsitektur Modular &amp; Boundaries</h1>
      <fc-transfer-panel />
    </main>
  `,
})
export class AppComponent {}
