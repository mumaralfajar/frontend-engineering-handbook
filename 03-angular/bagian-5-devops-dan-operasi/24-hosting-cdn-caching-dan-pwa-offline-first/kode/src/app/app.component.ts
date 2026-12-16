// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { OfflineOutboxService } from './core/offline-outbox.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M24 · Hosting, CDN &amp; PWA Offline Outbox</h1>
      <p data-testid="outbox-count">
        Antrean offline: {{ outbox.queue().length }}
      </p>
    </main>
  `,
})
export class AppComponent {
  readonly outbox = inject(OfflineOutboxService);
}
