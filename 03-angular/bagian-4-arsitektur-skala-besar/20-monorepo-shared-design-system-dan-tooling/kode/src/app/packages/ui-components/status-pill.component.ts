// File: src/app/packages/ui-components/status-pill.component.ts
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  FINCORE_DESIGN_TOKENS,
  type FinCoreTone,
} from '../ui-tokens/design-tokens';

const TONE_COLOR: Record<FinCoreTone, string> = {
  primary: FINCORE_DESIGN_TOKENS.colorPrimary,
  success: FINCORE_DESIGN_TOKENS.colorSuccess,
  warning: FINCORE_DESIGN_TOKENS.colorWarning,
  danger: FINCORE_DESIGN_TOKENS.colorDanger,
};

@Component({
  selector: 'fc-status-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      data-testid="status-pill"
      [style.borderColor]="colorHex()"
      [style.color]="colorHex()"
      style="border: 1px solid; padding: 2px 8px; border-radius: 999px;"
    >
      {{ label() }}
    </span>
  `,
})
export class StatusPillComponent {
  readonly label = input.required<string>();
  readonly tone = input<FinCoreTone>('primary');
  readonly colorHex = computed(() => TONE_COLOR[this.tone()]);
}
