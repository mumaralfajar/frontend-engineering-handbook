// File: src/app/libs/shared/ui/fincore-badge.component.ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'fc-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="fc-badge" [attr.data-tone]="tone()">{{ label() }}</span>`,
})
export class FincoreBadgeComponent {
  readonly label = input.required<string>();
  readonly tone = input<'ok' | 'warn' | 'offline'>('ok');
}
