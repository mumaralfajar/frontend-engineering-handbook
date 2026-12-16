// File: src/app/shared/has-permission.directive.ts
import { Directive, computed, inject, input } from '@angular/core';
import { RbacAbacService } from '../core/rbac-abac.service';

@Directive({
  selector: '[fcRequireRole]',
  host: {
    '[attr.hidden]': 'isAllowed() ? null : ""',
    '[attr.aria-hidden]': 'isAllowed() ? null : "true"',
  },
})
export class HasPermissionDirective {
  private readonly rbac = inject(RbacAbacService);
  readonly fcRequireRole = input.required<'MAKER' | 'CHECKER'>();

  readonly isAllowed = computed(
    () => this.rbac.actor().role === this.fcRequireRole()
  );
}
