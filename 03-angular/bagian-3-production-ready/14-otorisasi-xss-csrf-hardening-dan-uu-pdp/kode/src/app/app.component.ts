// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { PiiAuditService } from './core/pii-audit.service';
import { HasPermissionDirective } from './shared/has-permission.directive';

@Component({
  selector: 'fc-root',
  imports: [HasPermissionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M14 · RBAC/ABAC, XSS/CSRF &amp; UU PDP</h1>
      <p data-testid="masked-nik">{{ pii.maskNik('3171000000000001') }}</p>
      <p data-testid="safe-note">{{ untrustedNote() }}</p>
      <button type="button" fcRequireRole="CHECKER" data-testid="checker-btn">
        Panel Otorisasi Checker
      </button>
    </main>
  `,
})
export class AppComponent {
  readonly pii = inject(PiiAuditService);
  readonly untrustedNote = signal('<script>alert(1)</script>Transfer kliring');
}
