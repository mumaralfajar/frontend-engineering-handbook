// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { AuditHoverDirective } from './audit-hover.directive';
import {
  AuditLogService,
  FINCORE_CONFIG,
  OPTIONAL_AUDIT_PREFIX,
} from './fincore.tokens';
import { MaskNikPipe } from './mask-nik.pipe';

@Component({
  selector: 'fc-root',
  imports: [MaskNikPipe],
  hostDirectives: [AuditHoverDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore DI &amp; UU PDP Masking ({{ config.portalDomain }})</h1>
      <p data-testid="masked-nik">NIK Nasabah: {{ nik() | maskNik }}</p>
      <p data-testid="prefix">Audit Prefix: {{ prefix }}</p>
      <p data-testid="audit-count">Log tercatat: {{ audit.entries().length }}</p>
    </main>
  `,
})
export class AppComponent {
  readonly config = inject(FINCORE_CONFIG);
  readonly audit = inject(AuditLogService);
  readonly prefix = inject(OPTIONAL_AUDIT_PREFIX, { optional: true }) ?? 'DEFAULT';
  readonly nik = signal('3171000000000001');
}
