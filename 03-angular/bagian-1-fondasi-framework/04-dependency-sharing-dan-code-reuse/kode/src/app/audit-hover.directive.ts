// File: src/app/audit-hover.directive.ts
import { Directive, inject, signal } from '@angular/core';
import { AuditLogService } from './fincore.tokens';

@Directive({
  selector: '[fcAuditHover]',
  host: {
    '[attr.data-hovered]': 'hovered()',
    '(mouseenter)': 'onEnter()',
    '(mouseleave)': 'onLeave()',
  },
})
export class AuditHoverDirective {
  private readonly audit = inject(AuditLogService);
  readonly hovered = signal(false);

  onEnter(): void {
    this.hovered.set(true);
    this.audit.record('hover:cif-row');
  }

  onLeave(): void {
    this.hovered.set(false);
  }
}
