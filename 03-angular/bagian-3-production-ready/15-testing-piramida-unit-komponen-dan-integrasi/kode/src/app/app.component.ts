// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TransferApprovalComponent } from './transfer-approval.component';

@Component({
  selector: 'fc-root',
  imports: [TransferApprovalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M15 · Piramida Testing Vitest &amp; Harness</h1>
      <fc-transfer-approval />
    </main>
  `,
})
export class AppComponent {}
