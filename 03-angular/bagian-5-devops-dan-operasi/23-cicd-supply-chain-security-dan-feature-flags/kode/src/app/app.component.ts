// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FeatureFlagsService } from './core/feature-flags.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M23 · CI/CD &amp; OpenFeature Flags</h1>
      <p data-testid="flag-status">
        BI-FAST Batch: {{ flags.isEnabled('fincore.biFastBatch') ? 'ON' : 'OFF' }}
      </p>
    </main>
  `,
})
export class AppComponent {
  readonly flags = inject(FeatureFlagsService);
}
