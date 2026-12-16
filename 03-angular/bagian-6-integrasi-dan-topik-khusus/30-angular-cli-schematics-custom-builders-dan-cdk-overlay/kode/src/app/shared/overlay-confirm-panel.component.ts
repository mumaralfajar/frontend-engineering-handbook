// File: src/app/shared/overlay-confirm-panel.component.ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

@Component({
  selector: 'fc-overlay-confirm-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="dialog" aria-modal="true" aria-label="Konfirmasi Aksi FinCore">
      <p data-testid="overlay-msg">{{ message() }}</p>
    </div>
  `,
})
export class OverlayConfirmPanelComponent {
  readonly message = signal('Konfirmasi otorisasi cabang aktif.');
}
