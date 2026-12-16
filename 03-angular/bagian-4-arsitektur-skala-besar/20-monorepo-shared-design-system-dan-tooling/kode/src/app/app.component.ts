// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { isValidFinCoreCif } from './packages/shared-validation/cif-validator';
import { StatusPillComponent } from './packages/ui-components/status-pill.component';

@Component({
  selector: 'fc-root',
  imports: [StatusPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M20 · Monorepo Nx &amp; Shared Design System</h1>
      <fc-status-pill
        [label]="cifValid() ? 'CIF VALID' : 'CIF INVALID'"
        [tone]="cifValid() ? 'success' : 'danger'"
      />
    </main>
  `,
})
export class AppComponent {
  readonly cifValid = signal(isValidFinCoreCif('CIF-2026'));
}
